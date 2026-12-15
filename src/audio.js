// 모든 소리는 WebAudio로 합성한다.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  tone(freq, dur, { type = 'sine', vol = 0.3, to = freq, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  noise(dur, { vol = 0.3, freq = 1200, to = freq, delay = 0, q = 0.8 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  jump() { this.tone(300, 0.16, { type: 'square', vol: 0.09, to: 620 }); }
  land() { this.noise(0.09, { vol: 0.22, freq: 260 }); }
  ding() { this.tone(1180, 0.22, { vol: 0.16 }); this.tone(1570, 0.3, { vol: 0.14, delay: 0.1 }); }
  pop() { this.tone(520, 0.07, { type: 'triangle', vol: 0.2, to: 900 }); }
  snap() { this.tone(880, 0.05, { type: 'square', vol: 0.12 }); this.tone(1320, 0.18, { vol: 0.2, delay: 0.05 }); }
  buzzer() { this.tone(150, 0.5, { type: 'sawtooth', vol: 0.28, to: 120 }); this.tone(158, 0.5, { type: 'square', vol: 0.14, to: 124 }); }
  fall() { this.tone(700, 0.5, { type: 'triangle', vol: 0.22, to: 90 }); }
  vanish() { this.noise(0.18, { vol: 0.2, freq: 2400, to: 400 }); }
  invert() { this.tone(220, 0.3, { type: 'sawtooth', vol: 0.12, to: 660 }); this.tone(660, 0.3, { type: 'sawtooth', vol: 0.1, to: 220 }); }
  tick(hi) { this.tone(hi ? 1400 : 1000, 0.04, { type: 'square', vol: 0.06 }); }
  heartbeat() { this.tone(64, 0.13, { vol: 0.5, to: 42 }); this.tone(56, 0.14, { vol: 0.35, to: 38, delay: 0.17 }); }
  puff() { this.noise(0.3, { vol: 0.1, freq: 3200, to: 1200 }); }
  munch() { this.noise(0.08, { vol: 0.25, freq: 900, to: 400 }); }
  rage() { this.tone(110, 0.35, { type: 'sawtooth', vol: 0.3, to: 70 }); this.noise(0.3, { vol: 0.2, freq: 500 }); }
  door() { this.noise(1.1, { vol: 0.16, freq: 180, to: 420 }); this.tone(523, 0.2, { vol: 0.2 }); this.tone(784, 0.4, { vol: 0.2, delay: 0.16 }); }
  zone() { this.tone(392, 0.14, { type: 'triangle', vol: 0.22 }); this.tone(587, 0.24, { type: 'triangle', vol: 0.22, delay: 0.12 }); }
  whistle() { this.tone(260, 1.5, { type: 'triangle', vol: 0.22, to: 2400 }); }
  boom() { this.noise(1.3, { vol: 0.9, freq: 700, to: 60, q: 0.4 }); this.tone(130, 0.9, { vol: 0.7, to: 28 }); }
  fanfare() {
    [523, 523, 523, 698, 880, 784, 1047].forEach((f, i) =>
      this.tone(f, i === 6 ? 0.7 : 0.16, { type: 'square', vol: 0.11, delay: [0, 0.12, 0.24, 0.36, 0.56, 0.74, 0.92][i] }));
  }
  honk() { for (const d of [0, 0.2]) { this.tone(392, 0.15, { type: 'sawtooth', vol: 0.16, delay: d }); this.tone(494, 0.15, { type: 'sawtooth', vol: 0.14, delay: d }); } }
  meow(k) { this.tone(620 * k, 0.16, { type: 'triangle', vol: 0.2, to: 980 * k }); this.tone(980 * k, 0.26, { type: 'triangle', vol: 0.2, to: 520 * k, delay: 0.15 }); }
  creak() { this.tone(190, 0.5, { type: 'sawtooth', vol: 0.09, to: 320 }); this.noise(0.4, { vol: 0.08, freq: 1500, to: 700, q: 6 }); }
  water() { this.noise(1.1, { vol: 0.5, freq: 900, to: 2600, q: 0.5 }); }
  mumble() { for (let i = 0; i < 5; i++) this.tone(190 + (i % 3) * 45, 0.09, { type: 'square', vol: 0.07, delay: i * 0.11 }); }
  flap() { for (let i = 0; i < 12; i++) this.noise(0.07, { vol: 0.3, freq: 700 + (i % 3) * 260, to: 350, delay: i * 0.055 }); }
  ref() { this.tone(2350, 0.35, { type: 'square', vol: 0.07, to: 2500 }); this.tone(2420, 0.35, { type: 'square', vol: 0.06, to: 2300 }); }
  // 통화 대기음 느낌의 루프. step 은 0부터 계속 증가한다.
  holdMusic(step) {
    const mel = [659, 0, 784, 880, 0, 784, 659, 0, 587, 0, 698, 784, 0, 698, 587, 0];
    const bass = [131, 0, 196, 0, 131, 0, 196, 0, 147, 0, 220, 0, 147, 0, 220, 0];
    const m = mel[step % 16];
    const b = bass[step % 16];
    if (m) this.tone(m, 0.3, { type: 'triangle', vol: 0.08 });
    if (b) this.tone(b, 0.24, { vol: 0.12 });
  }
}
