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
  return {
    resume,
    creak() { beep(120, 0.3, 'sawtooth', 0.04); },
    splash() { beep(220, 0.15, 'triangle', 0.06); },
    dive() { beep(80, 0.6, 'square', 0.05); },
    click() { beep(660, 0.05, 'square', 0.03); },
  };
}