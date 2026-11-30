// Audio synth: every sound is generated with WebAudio, no external files.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let ambienceNode = null;

  function ensure() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }
  function beep(freq = 440, dur = 0.1, type = 'sine', vol = 0.05) {
    const c = ensure();
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  }
  function resume() {
    const c = ensure();
    if (!muted && c.state === 'suspended') c.resume();
  }
  function toggleMute() {
    const c = ensure();
    muted = !muted;
    if (muted) { if (c.state === 'running') c.suspend(); }
    else if (c.state === 'suspended') c.resume();
    return muted;
  }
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

  // ocean bed: brown-ish noise loop with a slow swell
  function ambience() {
    if (ambienceNode) return;
    const c = ensure();
    const seconds = 4;
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      d[i] = last * 2.2;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = c.createGain(); g.gain.value = 0.10;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = c.createGain(); lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start(); lfo.start();
    ambienceNode = { src, g, lfo };
  }

  // dive horn: a low bellow that swells and falls away
  function horn() {
    const c = ensure();
    const t0 = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 430;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(64, t0);
    o.frequency.exponentialRampToValueAtTime(96, t0 + 0.55);
    o.frequency.exponentialRampToValueAtTime(48, t0 + 1.7);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.75);
    o.connect(lp); lp.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + 1.8);
  }

  // creature song: two detuned low voices gliding past each other
  function song() {
    const c = ensure();
    const t0 = c.currentTime;
    for (const [start, end, vol, detune] of [[64, 48, 0.075, -7], [96, 72, 0.05, 9]]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.detune.value = detune;
      o.frequency.setValueAtTime(start, t0);
      o.frequency.linearRampToValueAtTime(end, t0 + 3.2);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.4);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + 3.5);
    }
  }

  function chime() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => beep(f, 0.45, 'triangle', 0.07), i * 130));
  }

  // capsize roar: a water-and-stone swell that ends in a deep hit
  function roar() {
    const { c, src } = noiseSource(1.1);
    const t0 = c.currentTime;
    const bp = c.createBiquadFilter(); bp.type = 'lowpass';
    bp.frequency.setValueAtTime(1100, t0);
    bp.frequency.exponentialRampToValueAtTime(120, t0 + 1.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0);
    const o = c.createOscillator(); const og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(32, t0 + 0.7);
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.26, t0 + 0.05);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    o.connect(og); og.connect(c.destination);
    o.start(t0); o.stop(t0 + 0.95);
  }

  return {
    resume,
    toggleMute,
    get muted() { return muted; },
    ambience,
    creak() { beep(120, 0.3, 'sawtooth', 0.04); },
    splash() { beep(220, 0.15, 'triangle', 0.06); },
    dive() { beep(80, 0.6, 'square', 0.05); },
    click() { beep(660, 0.05, 'square', 0.03); },
    crate() {
      beep(520, 0.08, 'triangle', 0.05);
      setTimeout(() => beep(780, 0.16, 'triangle', 0.05), 90);
    },
    horn,
    song,
    chime,
    roar,
    tock, thunk,
  };
}
