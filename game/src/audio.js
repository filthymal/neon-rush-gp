// NEON RUSH GP — all sound is synthesised with WebAudio: a two-oscillator
// engine hum pitched by speed, a filtered-noise skid, UI beeps, a checkpoint
// chime, and a looping synthwave bassline + pad sequencer. No audio files.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // engine: saw + square an octave down, through a lowpass
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 60;
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineOsc2.frequency.value = 30;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.4;
    this.engineOsc1.connect(filter);
    this.engineOsc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc1.start();
    this.engineOsc2.start();

    // skid: looped noise through a bandpass
    const noiseLen = ctx.sampleRate * 1;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    this.skidSrc = ctx.createBufferSource();
    this.skidSrc.buffer = noiseBuf;
    this.skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1100;
    skidFilter.Q.value = 1.2;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(ctx.destination);
    this.skidSrc.start();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165;
    this.engineOsc1.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.06 : 0.0, t, 0.1);
  }

  setSkid(amount) {
    if (!this.ctx) return;
    this.skidGain.gain.setTargetAtTime(Math.max(0, Math.min(0.12, amount)), this.ctx.currentTime, 0.08);
  }

  beep(freq = 880, dur = 0.12, type = 'square', vol = 0.12) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  checkpoint() {
    this.beep(660, 0.1, 'square', 0.12);
    setTimeout(() => this.beep(880, 0.1, 'square', 0.12), 90);
    setTimeout(() => this.beep(1320, 0.22, 'square', 0.12), 180);
  }

  fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.beep(f, 0.25, 'triangle', 0.14), i * 120));
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    // A-minor synthwave loop: 8th-note bass + pad stab every bar.
    const bass = [55, 55, 65.41, 55, 49, 49, 58.27, 82.41];
    const pad = [220, 261.63, 329.63];
    const stepDur = 0.21;
    this.step = 0;
    this.musicTimer = setInterval(() => {
      if (!this.musicOn || !this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const s = this.step % 8;
      // bass note
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = bass[s];
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 420;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepDur);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + stepDur);
      // pad stab on bar starts
      if (s === 0) {
        for (const f of pad) {
          const po = ctx.createOscillator();
          const pg = ctx.createGain();
          po.type = 'triangle';
          po.frequency.value = f;
          pg.gain.setValueAtTime(0.0001, t);
          pg.gain.exponentialRampToValueAtTime(0.035, t + 0.1);
          pg.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 7);
          po.connect(pg);
          pg.connect(ctx.destination);
          po.start(t);
          po.stop(t + stepDur * 7);
        }
      }
      this.step++;
    }, stepDur * 1000);
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    return this.musicOn;
  }
}
