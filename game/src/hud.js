// HUD: keel dial with dive countdown ring, sea level, height-to-beam, score.
export function createHud() {
  // top-left: big SEA level and distance to the golden beam
  const left = document.createElement('div');
  left.id = 'hud-left';
  left.style.cssText = 'position:fixed;top:16px;left:16px;display:flex;flex-direction:column;gap:8px;pointer-events:none;z-index:6;';
  const seaBox = document.createElement('div');
  seaBox.style.cssText = 'background:rgba(8,16,28,0.72);border:2px solid rgba(255,255,255,0.55);border-radius:12px;padding:10px 14px;min-width:150px;';
  const seaLabel = document.createElement('div');
  seaLabel.style.cssText = 'font:700 13px/1 sans-serif;color:#9fd6ff;letter-spacing:1px;';
  seaLabel.textContent = 'SEA LEVEL';
  const seaVal = document.createElement('div');
  seaVal.style.cssText = 'font:900 40px/1 monospace;color:#fff;text-shadow:0 2px 4px #000;';
  seaVal.textContent = '-2.0';
  seaBox.append(seaLabel, seaVal);
  const spireBox = document.createElement('div');
  spireBox.style.cssText = 'background:rgba(8,16,28,0.72);border:2px solid rgba(255,215,0,0.7);border-radius:12px;padding:10px 14px;min-width:150px;';
  const spireLabel = document.createElement('div');
  spireLabel.style.cssText = 'font:700 13px/1 sans-serif;color:#ffd27f;letter-spacing:1px;';
  spireLabel.textContent = 'SPIRE';
  const spireVal = document.createElement('div');
  spireVal.style.cssText = 'font:900 34px/1 monospace;color:#ffd27f;text-shadow:0 2px 4px #000;';
  spireVal.textContent = '0 / 24';
  const spireHint = document.createElement('div');
  spireHint.style.cssText = 'font:700 11px/1.2 sans-serif;color:#ffd27f;opacity:0.9;';
  spireHint.textContent = 'Light a lantern in the beam';
  spireBox.append(spireLabel, spireVal, spireHint);

  const diveBox = document.createElement('div');
  diveBox.style.cssText = 'background:rgba(8,16,28,0.72);border:2px solid rgba(255,120,120,0.7);border-radius:12px;padding:10px 14px;min-width:150px;';
  const diveLabel = document.createElement('div');
  diveLabel.style.cssText = 'font:700 13px/1 sans-serif;color:#ff9a9a;letter-spacing:1px;';
  diveLabel.textContent = 'DIVE';
  const diveVal = document.createElement('div');
  diveVal.style.cssText = 'font:900 26px/1 monospace;color:#fff;text-shadow:0 2px 4px #000;';
  diveVal.textContent = '0 \u00b7 next 2:00';
  diveBox.append(diveLabel, diveVal);

  left.append(seaBox, spireBox, diveBox);
  document.body.appendChild(left);

  // top-center: keel dial with an outer dive countdown ring
  const dialWrap = document.createElement('div');
  dialWrap.id = 'keel-dial';
  dialWrap.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);width:124px;height:124px;pointer-events:none;z-index:6;';
  const diveRing = document.createElement('div');
  diveRing.style.cssText = 'position:absolute;inset:0;border-radius:50%;';
  const RING_MASK = 'radial-gradient(farthest-side, transparent calc(100% - 8px), #000 calc(100% - 7px))';
  diveRing.style.webkitMask = RING_MASK;
  diveRing.style.mask = RING_MASK;
  diveRing.style.background = 'conic-gradient(#ffd27f 0deg, rgba(0,0,0,0.35) 0deg)';
  dialWrap.appendChild(diveRing);
  const dial = document.createElement('div');
  dial.style.cssText = 'position:absolute;inset:12px;border-radius:50%;background:conic-gradient(#2ecc71 0deg 75deg,#f1c40f 75deg 107deg,#e74c3c 107deg 180deg,#3a3f46 180deg 360deg);border:3px solid #fff;box-shadow:0 0 10px #000;';
  const dialCenter = document.createElement('div');
  dialCenter.style.cssText = 'position:absolute;inset:16px;border-radius:50%;background:rgba(0,0,0,0.6);';
  dial.appendChild(dialCenter);
  const needle = document.createElement('div');
  needle.style.cssText = 'position:absolute;left:50%;top:8px;width:3px;height:38px;background:#fff;transform-origin:50% 34px;box-shadow:0 0 4px #000;';
  dial.appendChild(needle);
  const dialLabel = document.createElement('div');
  dialLabel.style.cssText = 'position:absolute;left:0;right:0;bottom:6px;text-align:center;font:900 11px sans-serif;color:#fff;text-shadow:0 1px 2px #000;';
  dialLabel.textContent = 'KEEL';
  dial.appendChild(dialLabel);
  dialWrap.appendChild(dial);
  document.body.appendChild(dialWrap);

  // top-right: big score
  const scoreBox = document.createElement('div');
  scoreBox.id = 'hud-score';
  scoreBox.style.cssText = 'position:fixed;top:16px;right:16px;background:rgba(8,16,28,0.72);border:2px solid rgba(255,255,255,0.55);border-radius:12px;padding:10px 14px;min-width:150px;text-align:right;pointer-events:none;z-index:6;';
  const scoreLabel = document.createElement('div');
  scoreLabel.style.cssText = 'font:700 13px/1 sans-serif;color:#fff;letter-spacing:1px;';
  scoreLabel.textContent = 'SCORE';
  const scoreVal = document.createElement('div');
  scoreVal.id = 'hud-score-val';
  scoreVal.style.cssText = 'font:900 40px/1 monospace;color:#fff;text-shadow:0 2px 4px #000;';
  scoreVal.textContent = '0';
  const bestVal = document.createElement('div');
  bestVal.id = 'hud-score-best';
  bestVal.style.cssText = 'font:700 14px/1 sans-serif;color:#ffd27f;';
  bestVal.textContent = 'BEST 0';
  const modeVal = document.createElement('div');
  modeVal.id = 'hud-mode';
  modeVal.style.cssText = 'font:700 12px/1 sans-serif;color:#9fd6ff;letter-spacing:1px;margin-top:2px;';
  modeVal.textContent = 'OPEN SEA';
  scoreBox.append(scoreLabel, scoreVal, bestVal, modeVal);
  document.body.appendChild(scoreBox);

  // keep the height meter (thin, right side) but enlarged
  const meter = document.createElement('div');
  meter.id = 'height-meter';
  meter.style.cssText = 'position:fixed;right:16px;top:50%;transform:translateY(-50%);width:22px;height:40vh;background:rgba(0,0,0,0.35);border:2px solid rgba(255,255,255,0.4);border-radius:6px;z-index:6;pointer-events:none;overflow:hidden;';
  const fill = document.createElement('div');
  fill.id = 'height-fill';
  fill.style.cssText = 'position:absolute;bottom:0;left:0;right:0;height:0%;background:linear-gradient(180deg,#7fff7f,#2ecc71);border-radius:4px;';
  meter.appendChild(fill);
  const goal = document.createElement('div');
  goal.id = 'height-goal';
  goal.style.cssText = 'position:absolute;left:-4px;right:-4px;top:0;height:3px;background:#ffd700;box-shadow:0 0 6px #ffd700;';
  meter.appendChild(goal);
  document.body.appendChild(meter);

  const panel = { seaVal, spireVal, diveVal, scoreVal, bestVal, modeVal, needle, diveRing, fill, goal };

  return {
    update({ tiltDeg, dives, seaLevel, height, targetHeight, diveCountdown, nextDiveInterval, score, best, mode }) {
      const dc = (diveCountdown !== undefined) ? diveCountdown : 0;
      seaVal.textContent = Number(seaLevel).toFixed(1);
      const maxH = targetHeight || (seaLevel + 24);
      const toBeam = Math.max(0, Math.round(maxH - height));
      spireVal.textContent = `${Math.max(0, Math.round(height))} / ${Math.round(maxH)}`;
      if (score !== undefined) scoreVal.textContent = Math.floor(score);
      if (best !== undefined) bestVal.textContent = 'BEST ' + best;
      if (mode !== undefined) modeVal.textContent = mode;
      // dive pressure line
      const mins = Math.floor(dc / 60);
      const secs = Math.floor(dc % 60);
      const diveNo = (dives || 0) + 1;
      diveVal.textContent = `${dives || 0} \u00b7 next ${mins}:${String(secs).padStart(2, '0')}`;
      const ang = Math.min(180, (tiltDeg / 35) * 150);
      needle.style.transform = `translateX(-50%) rotate(${ang}deg)`;
      // dive countdown ring
      const interval = nextDiveInterval || 120;
      const frac = Math.max(0, Math.min(1, dc / interval));
      const deg = Math.round(frac * 360);
      diveRing.style.background = `conic-gradient(#ffd27f ${deg}deg, rgba(0,0,0,0.35) ${deg}deg)`;
      const pct = Math.min(100, Math.max(0, (height / maxH) * 100));
      fill.style.height = pct + '%';
      goal.style.top = '2%';
    },
  };
}
