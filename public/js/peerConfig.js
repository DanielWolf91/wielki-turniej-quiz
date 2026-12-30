// Shared WebRTC / PeerJS configuration & helpers for reliable PC + mobile connections
export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turns:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

export function createPeerOptions() {
  return {
    debug: 0,
    pingInterval: 5000,
    config: {
      iceServers: ICE_SERVERS,
      iceCandidatePoolSize: 4,
    },
  };
}

export function normalizeRoomCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatPeerError(err, role = 'player') {
  const type = err?.type || '';
  if (type === 'peer-unavailable') {
    return 'Nie znaleziono aktywnego pokoju o tym kodzie. Sprawdź kod i upewnij się, że ekran TV jest otwarty.';
  }
  if (type === 'network' || type === 'socket-error' || type === 'socket-closed') {
    return 'Utracono połączenie z serwerem sygnalizacyjnym. Sprawdź internet, wyłącz VPN/adblocka dla PeerJS i spróbuj ponownie.';
  }
  if (type === 'server-error') {
    return 'Serwer łączenia pokojów chwilowo nie odpowiada. Odczekaj kilka sekund i kliknij ponownie.';
  }
  if (type === 'webrtc') {
    return 'Przeglądarka lub zapora sieciowa (NAT/firewall) zablokowała połączenie WebRTC. Spróbuj innej sieci (np. hotspot z telefonu) albo innej przeglądarki.';
  }
  if (type === 'browser-incompatible') {
    return 'Ta przeglądarka nie obsługuje połączeń WebRTC. Użyj Chrome, Edge, Firefox lub Safari.';
  }
  if (role === 'host') {
    return `Błąd sieci P2P (${type || 'nieznany'}). Odśwież stronę, aby utworzyć nowy pokój.`;
  }
  return `Nie udało się połączyć (${type || 'timeout'}). Sprawdź kod pokoju i spróbuj ponownie.`;
}
