/**
 * Tiny Web Audio synthesizer for TV game-show SFX (no external MP3 files needed).
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('wt_muted') === '1';
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('wt_muted', this.muted ? '1' : '0');
    return this.muted;
  }

  tone(freq, duration = 0.14, type = 'sine', gain = 0.12, delay = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  correct() {
    this.tone(523.25, 0.12, 'triangle', 0.14, 0);
    this.tone(659.25, 0.14, 'triangle', 0.14, 0.09);
    this.tone(783.99, 0.24, 'triangle', 0.15, 0.18);
  }

  wrong() {
    this.tone(240, 0.18, 'sawtooth', 0.08, 0);
    this.tone(185, 0.28, 'sawtooth', 0.08, 0.14);
  }

  tick() {
    this.tone(880, 0.05, 'square', 0.04, 0);
  }

  questionStart() {
    this.tone(440, 0.1, 'triangle', 0.11, 0);
    this.tone(587.33, 0.18, 'triangle', 0.12, 0.08);
  }

  wheelSpin() {
    for (let i = 0; i < 14; i += 1) {
      this.tone(360 + (i % 4) * 90, 0.04, 'triangle', 0.06, i * (0.06 + i * 0.014));
    }
  }

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, 0.28, 'triangle', 0.14, idx * 0.11));
  }
}

window.WT_SFX = new SoundEngine();
