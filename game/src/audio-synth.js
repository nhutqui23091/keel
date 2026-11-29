// Audio synth: generates creaks/water sounds with WebAudio (no external files).
export function createAudio() {
  let ctx = null;
  function ensure() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); return ctx; }
  function beep(freq = 440, dur = 0.1, type = 'sine', vol = 0.05) {
    const c = ensure();
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  }
  function resume() { const c = ensure(); if (c.state === 'suspended') c.resume(); }
  // short decaying noise buffer, for the click of a block giving way and the body of a placement
  function noiseSource(dur) {
    const c = ensure();
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    return { c, src };
  }
  // "tock": a block breaking - a bright click with a fast falling pitch
  function tock() {
    const { c, src } = noiseSource(0.05);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 1.4;
    const g = c.createGain(); g.gain.value = 0.20;
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start();
    const t0 = c.currentTime;
    const o = c.createOscillator(); const og = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1300, t0);
    o.frequency.exponentialRampToValueAtTime(560, t0 + 0.05);
    og.gain.setValueAtTime(0.07, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    o.connect(og); og.connect(c.destination);
    o.start(t0); o.stop(t0 + 0.08);
  }
  // "thunk": a block set down - a heavier low body plus a muted knock
  function thunk() {
    const { c, src } = noiseSource(0.14);
    const t0 = c.currentTime;
    const o = c.createOscillator(); const og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(210, t0);
    o.frequency.exponentialRampToValueAtTime(48, t0 + 0.2);
    og.gain.setValueAtTime(0.001, t0);
    og.gain.exponentialRampToValueAtTime(0.24, t0 + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
    o.connect(og); og.connect(c.destination);
    o.start(t0); o.stop(t0 + 0.27);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760;
    const ng = c.createGain(); ng.gain.value = 0.13;
    src.connect(lp); lp.connect(ng); ng.connect(c.destination);
    src.start(t0);
  }
  return {
    resume,
    creak() { beep(120, 0.3, 'sawtooth', 0.04); },
    splash() { beep(220, 0.15, 'triangle', 0.06); },
    dive() { beep(80, 0.6, 'square', 0.05); },
    click() { beep(660, 0.05, 'square', 0.03); },
    crate() {
      beep(520, 0.08, 'triangle', 0.05);
      setTimeout(() => beep(780, 0.16, 'triangle', 0.05), 90);
    },
    tock, thunk,
  };
}