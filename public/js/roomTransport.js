/**
 * Reliable, NAT-proof real-time room transport for ŻABQUIZ on static GitHub Pages.
 * Uses pure MQTT 3.1.1 over TLS WebSockets (WSS) with automatic broker failover
 * (EMQX -> HiveMQ), bypassing WebRTC symmetric-NAT / CGNAT / TURN timeouts.
 */

export const WSS_BROKERS = [
  { id: 'emqx', label: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { id: 'hivemq', label: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function encodeVarLen(len) {
  const out = [];
  let n = len;
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) b |= 0x80;
    out.push(b);
  } while (n > 0);
  return out;
}

function encodeUtf8(str) {
  const bytes = enc.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export function buildConnectPacket(clientId, keepAliveSec = 25) {
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04,                               // MQTT 3.1.1
    0x02,                               // Clean Session
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payload = encodeUtf8(clientId);
  const rem = encodeVarLen(varHeader.length + payload.length);
  return concatBytes([new Uint8Array([0x10, ...rem]), varHeader, payload]);
}

export function buildSubscribePacket(packetId, topics) {
  const parts = [new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff])];
  for (const t of topics) {
    parts.push(encodeUtf8(t));
    parts.push(new Uint8Array([0x00])); // QoS 0
  }
  const body = concatBytes(parts);
  const rem = encodeVarLen(body.length);
  return concatBytes([new Uint8Array([0x82, ...rem]), body]);
}

export function buildPublishPacket(topic, textPayload) {
  const tBytes = encodeUtf8(topic);
  const pBytes = enc.encode(textPayload);
  const rem = encodeVarLen(tBytes.length + pBytes.length);
  return concatBytes([new Uint8Array([0x30, ...rem]), tBytes, pBytes]);
}

export function parseMqttPackets(buffer) {
  const packets = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const header = buffer[offset];
    const type = header >> 4;
    let multiplier = 1;
    let remLen = 0;
    let idx = offset + 1;
    let completeLen = false;
    while (idx < buffer.length) {
      const byte = buffer[idx++];
      remLen += (byte & 0x7f) * multiplier;
      multiplier *= 128;
      if ((byte & 0x80) === 0) {
        completeLen = true;
        break;
      }
      if (multiplier > 128 * 128 * 128) break;
    }
    if (!completeLen || idx + remLen > buffer.length) break;

    const body = buffer.subarray(idx, idx + remLen);
    if (type === 2 && body.length >= 2) {
      packets.push({ type: 'connack', returnCode: body[1] });
    } else if (type === 3 && body.length >= 2) {
      const qos = (header >> 1) & 0x03;
      const tLen = (body[0] << 8) | body[1];
      let pStart = 2 + tLen;
      const topic = dec.decode(body.subarray(2, pStart));
      if (qos > 0) pStart += 2; // skip packetId if broker sends QoS 1/2
      const payload = dec.decode(body.subarray(pStart));
      packets.push({ type: 'publish', topic, payload });
    } else if (type === 9) {
      packets.push({ type: 'suback' });
    } else if (type === 13) {
      packets.push({ type: 'pingresp' });
    }
    offset = idx + remLen;
  }
  return { packets, remaining: buffer.subarray(offset) };
}

function makeClientId(prefix = 'zq') {
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  return `${prefix}_${rand}`.replace(/[^A-Za-z0-9_]/g, '').slice(0, 22);
}

/**
 * Low-level MQTT 3.1.1 over WSS connection with auto-ping and clean binary framing.
 */
class MqttWssClient {
  constructor(url, { clientId, topics = [], onOpen, onMessage, onClose, connectTimeoutMs = 5000 }) {
    this.url = url;
    this.clientId = clientId || makeClientId();
    this.topics = topics;
    this.onOpen = onOpen;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.ws = null;
    this.connected = false;
    this.destroyed = false;
    this.rxBuf = new Uint8Array(0);
    this.pingTimer = null;
    this.packetId = 1;
    this.connectTimer = null;

    this._start(connectTimeoutMs);
  }

  _start(timeoutMs) {
    try {
      this.ws = new WebSocket(this.url, 'mqtt');
      this.ws.binaryType = 'arraybuffer';
    } catch (err) {
      this._handleClose(err);
      return;
    }

    this.connectTimer = setTimeout(() => {
      if (!this.connected && !this.destroyed) {
        this.destroy();
        this.onClose?.(new Error('timeout'));
      }
    }, timeoutMs);

    this.ws.onopen = () => {
      if (this.destroyed) return;
      this.ws.send(buildConnectPacket(this.clientId, 25));
    };

    this.ws.onmessage = (ev) => {
      if (this.destroyed) return;
      const chunk = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : enc.encode(String(ev.data));
      this.rxBuf = concatBytes([this.rxBuf, chunk]);
      const { packets, remaining } = parseMqttPackets(this.rxBuf);
      this.rxBuf = remaining;

      for (const pkt of packets) {
        if (pkt.type === 'connack') {
          if (pkt.returnCode !== 0) {
            this.destroy();
            this.onClose?.(new Error(`MQTT CONNACK ${pkt.returnCode}`));
            return;
          }
          clearTimeout(this.connectTimer);
          this.connected = true;
          if (this.topics.length > 0) {
            this.ws.send(buildSubscribePacket(this.packetId++, this.topics));
          }
          this.pingTimer = setInterval(() => {
            if (this.ws?.readyState === WebSocket.OPEN) {
              try { this.ws.send(new Uint8Array([0xc0, 0x00])); } catch { /* ignore */ }
            }
          }, 18000);
          this.onOpen?.();
        } else if (pkt.type === 'publish') {
          this.onMessage?.(pkt.topic, pkt.payload);
        }
      }
    };

    this.ws.onerror = () => {
      // onclose will fire right after
    };

    this.ws.onclose = () => {
      this._handleClose();
    };
  }

  _handleClose(err) {
    clearTimeout(this.connectTimer);
    clearInterval(this.pingTimer);
    const wasDestroyed = this.destroyed;
    this.connected = false;
    if (!wasDestroyed) {
      this.onClose?.(err || new Error('closed'));
    }
  }

  publish(topic, obj) {
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return false;
    try {
      const str = typeof obj === 'string' ? obj : JSON.stringify(obj);
      this.ws.send(buildPublishPacket(topic, str));
      return true;
    } catch {
      return false;
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    clearTimeout(this.connectTimer);
    clearInterval(this.pingTimer);
    this.connected = false;
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(new Uint8Array([0xe0, 0x00]));
        }
        this.ws.close();
      } catch { /* ignore */ }
      this.ws = null;
    }
  }
}

function topicBase(code) {
  return `zabquiz/v1/${code}`;
}

/**
 * Host relay server: accepts virtual connections with the exact same interface as PeerJS DataConnection
 * (.open, .send(msg), .close(), .on('data', cb), .on('close', cb)).
 */
export function createHostRelay(code, { onOpen, onConnection, onStatus, onError }) {
  let brokerIdx = 0;
  let client = null;
  let destroyed = false;
  let reconnectTimer = null;
  const virtualConns = new Map(); // cid -> virtualConn

  const base = topicBase(code);
  const inTopic = `${base}/in`;

  function getOrCreateConn(cid) {
    if (virtualConns.has(cid)) return virtualConns.get(cid);
    const listeners = { data: [], close: [] };
    const vConn = {
      id: cid,
      _isRelay: true,
      open: true,
      lastSeen: Date.now(),
      send(msg) {
        if (!vConn.open || !client?.connected) return;
        client.publish(`${base}/out/${cid}`, msg);
      },
      on(ev, cb) {
        if (listeners[ev]) listeners[ev].push(cb);
      },
      close() {
        if (!vConn.open) return;
        vConn.open = false;
        virtualConns.delete(cid);
        listeners.close.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
      },
      _emitData(msg) {
        vConn.lastSeen = Date.now();
        listeners.data.forEach((fn) => { try { fn(msg); } catch { /* ignore */ } });
      },
    };
    virtualConns.set(cid, vConn);
    onConnection?.(vConn);
    return vConn;
  }

  // Reap silently disconnected mobile/PC players if no activity/pong for 18s
  const staleCheck = setInterval(() => {
    const now = Date.now();
    for (const vConn of Array.from(virtualConns.values())) {
      if (now - vConn.lastSeen > 18000) {
        vConn.close();
      }
    }
  }, 6000);

  function connectBroker(idx) {
    if (destroyed) return;
    brokerIdx = idx % WSS_BROKERS.length;
    const broker = WSS_BROKERS[brokerIdx];
    if (client) { client.destroy(); client = null; }

    let opened = false;
    client = new MqttWssClient(broker.url, {
      clientId: makeClientId('zqh'),
      topics: [inTopic],
      connectTimeoutMs: 5000,
      onOpen: () => {
        opened = true;
        onOpen?.(broker);
      },
      onMessage: (_topic, payload) => {
        let env;
        try { env = JSON.parse(payload); } catch { return; }
        if (!env || typeof env !== 'object' || !env.cid || !env.msg) return;
        if (env.msg.type === 'client:bye') {
          const existing = virtualConns.get(env.cid);
          if (existing) existing.close();
          return;
        }
        const vConn = getOrCreateConn(String(env.cid));
        vConn._emitData(env.msg);
      },
      onClose: () => {
        if (destroyed) return;
        onStatus?.('reconnecting', broker);
        const nextIdx = opened ? brokerIdx : (brokerIdx + 1) % WSS_BROKERS.length;
        if (!opened && brokerIdx === WSS_BROKERS.length - 1) {
          onError?.(new Error('Nie udało się połączyć z serwerem pokoju.'));
        }
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => connectBroker(nextIdx), opened ? 1200 : 400);
      },
    });
  }

  connectBroker(0);

  const onVis = () => {
    if (document.visibilityState === 'visible' && !destroyed && (!client || !client.connected)) {
      clearTimeout(reconnectTimer);
      connectBroker(brokerIdx);
    }
  };
  document.addEventListener('visibilitychange', onVis);

  return {
    get brokerIndex() { return brokerIdx; },
    get connected() { return Boolean(client?.connected); },
    broadcast(msg) {
      if (client?.connected) {
        client.publish(`${base}/state`, msg);
      }
    },
    destroy() {
      destroyed = true;
      clearInterval(staleCheck);
      clearTimeout(reconnectTimer);
      document.removeEventListener('visibilitychange', onVis);
      for (const vc of Array.from(virtualConns.values())) vc.close();
      virtualConns.clear();
      if (client) { client.destroy(); client = null; }
    },
  };
}

/**
 * Player relay client: connects to the room via WSS (trying preferred broker first, then failover).
 * Exposes a DataConnection-like handle (.open, .send(msg), .close(), .on('data'), .on('close')).
 */
export function connectPlayerRelay(code, preferredBrokerIndex = 0, { onOpen, onData, onClose, onError, singleBroker = false }) {
  const cid = makeClientId('zqp');
  const base = topicBase(code);
  const inTopic = `${base}/in`;
  const outTopic = `${base}/out/${cid}`;
  const stateTopic = `${base}/state`;

  const order = singleBroker
    ? [preferredBrokerIndex % WSS_BROKERS.length]
    : Array.from({ length: WSS_BROKERS.length }, (_, i) => (preferredBrokerIndex + i) % WSS_BROKERS.length);

  let attempt = 0;
  let client = null;
  let destroyed = false;
  let everOpened = false;

  const connHandle = {
    id: cid,
    get open() { return Boolean(client?.connected && !destroyed); },
    send(msg) {
      if (!client?.connected || destroyed) return false;
      return client.publish(inTopic, { cid, msg });
    },
    close() {
      if (destroyed) return;
      if (client?.connected) {
        client.publish(inTopic, { cid, msg: { type: 'client:bye' } });
      }
      destroyed = true;
      window.removeEventListener('pagehide', sendBye);
      if (client) { client.destroy(); client = null; }
    },
  };

  function sendBye() {
    if (client?.connected) {
      client.publish(inTopic, { cid, msg: { type: 'client:bye' } });
    }
  }
  window.addEventListener('pagehide', sendBye);

  function tryConnect() {
    if (destroyed) return;
    if (attempt >= order.length) {
      onError?.({ type: 'network' });
      return;
    }
    const broker = WSS_BROKERS[order[attempt]];
    attempt += 1;
    if (client) { client.destroy(); client = null; }

    let thisOpened = false;
    client = new MqttWssClient(broker.url, {
      clientId: cid,
      topics: [outTopic, stateTopic],
      connectTimeoutMs: 4500,
      onOpen: () => {
        thisOpened = true;
        everOpened = true;
        // Brief 120ms pause ensures SUBSCRIBE is processed before first room:join publish
        setTimeout(() => {
          if (!destroyed && client?.connected) onOpen?.(connHandle, broker);
        }, 120);
      },
      onMessage: (_topic, payload) => {
        let msg;
        try { msg = JSON.parse(payload); } catch { return; }
        onData?.(msg);
      },
      onClose: () => {
        if (destroyed) return;
        if (!thisOpened) {
          tryConnect();
        } else if (everOpened) {
          onClose?.();
        }
      },
    });
  }

  tryConnect();
  return connHandle;
}
