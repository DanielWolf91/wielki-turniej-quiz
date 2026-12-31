/**
 * Web Audio game-show synthesizer for ŻABQUIZ (zero external audio files).
 * Auto-unlocks on first user gesture and persists mute state in localStorage.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = localStorage.getItem('wt_muted') === '1';
    this._bindUnlock();
  }

  _bindUnlock() {
    const unlock = () => {
      this.ensure();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      }
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('wt_muted', this.muted ? '1' : '0');
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime);
    }
    if (!this.muted) this.click();
    return this.muted;
  }

  tone(freq, duration = 0.14, type = 'sine', gain = 0.12, delay = 0, freqEnd = null) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd && freqEnd > 0) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  click() {
    this.tone(660, 0.045, 'triangle', 0.06, 0, 440);
  }

  pop() {
    this.tone(420, 0.075, 'sine', 0.09, 0, 760);
  }

  playerJoin() {
    this.tone(587.33, 0.1, 'triangle', 0.1, 0);
    this.tone(880, 0.16, 'triangle', 0.11, 0.075);
  }

  lock() {
    this.tone(330, 0.07, 'triangle', 0.1, 0, 520);
    this.tone(659.25, 0.12, 'sine', 0.11, 0.045);
  }

  questionStart() {
    this.tone(392.0, 0.09, 'triangle', 0.1, 0);
    this.tone(493.88, 0.09, 'triangle', 0.1, 0.07);
    this.tone(587.33, 0.2, 'triangle', 0.12, 0.14);
  }

  tick() {
    this.tone(980, 0.045, 'square', 0.035, 0, 780);
  }

  timeUp() {
    this.tone(220, 0.22, 'sawtooth', 0.08, 0, 146.83);
    this.tone(110, 0.35, 'triangle', 0.12, 0.05, 82.41);
  }

  correct() {
    this.tone(523.25, 0.12, 'triangle', 0.13, 0);
    this.tone(659.25, 0.14, 'triangle', 0.13, 0.08);
    this.tone(783.99, 0.22, 'triangle', 0.14, 0.16);
    this.tone(1046.5, 0.28, 'sine', 0.1, 0.22);
  }

  streak(count = 2) {
    const boost = Math.min(4, Math.max(0, count - 2)) * 45;
    this.tone(659.25 + boost, 0.1, 'triangle', 0.11, 0);
    this.tone(880 + boost, 0.12, 'triangle', 0.12, 0.07);
    this.tone(1174.66 + boost, 0.24, 'sine', 0.12, 0.14);
  }

  wrong() {
    this.tone(260, 0.18, 'sawtooth', 0.075, 0, 210);
    this.tone(195, 0.32, 'sawtooth', 0.08, 0.15, 138);
  }

  wheelSpin() {
    for (let i = 0; i < 16; i += 1) {
      const delay = i * (0.045 + i * 0.013);
      this.tone(320 + (i % 5) * 85, 0.04, 'triangle', 0.065, delay, 220);
    }
  }

  fanfare() {
    const melody = [
      [523.25, 0.14, 0],
      [659.25, 0.14, 0.11],
      [783.99, 0.14, 0.22],
      [1046.5, 0.38, 0.33],
      [783.99, 0.12, 0.56],
      [1046.5, 0.52, 0.68],
    ];
    melody.forEach(([f, dur, d]) => {
      this.tone(f, dur, 'triangle', 0.14, d);
      this.tone(f * 0.5, dur, 'sine', 0.08, d);
    });
  }
}

window.WT_SFX = new SoundEngine();
