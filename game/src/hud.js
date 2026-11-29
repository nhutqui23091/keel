// HUD: keel dial, dive timer, sea level, height meter.
export function createHud() {
  // top-left info panel
  const panel = document.createElement('div');
  panel.id = 'hud';
  panel.style.cssText = 'position:fixed;top:12px;left:12px;color:#e6f2ff;font:13px/1.4 monospace;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.35);padding:6px 10px;border-radius:6px;pointer-events:none;z-index:6;min-width:180px;';
  document.body.appendChild(panel);

  // round keel dial top center
  const dial = document.createElement('div');
  dial.id = 'keel-dial';
  dial.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);width:74px;height:74px;border-radius:50%;background:conic-gradient(#2ecc71 0deg 216deg,#f1c40f 216deg 288deg,#e74c3c 288deg 360deg);border:2px solid #fff;box-shadow:0 0 6px #000;pointer-events:none;z-index:6;';
  const dialCenter = document.createElement('div');
  dialCenter.style.cssText = 'position:absolute;inset:14px;border-radius:50%;background:rgba(0,0,0,0.55);';
  dial.appendChild(dialCenter);
  const needle = document.createElement('div');
  needle.style.cssText = 'position:absolute;left:50%;top:6px;width:2px;height:30px;background:#fff;transform-origin:50% 31px;box-shadow:0 0 4px #000;';
  dial.appendChild(needle);
  const dialLabel = document.createElement('div');
  dialLabel.style.cssText = 'position:absolute;left:0;right:0;bottom:4px;text-align:center;font:9px monospace;color:#fff;text-shadow:0 1px 2px #000;';
  dialLabel.textContent = 'KEEL';
  dial.appendChild(dialLabel);
  document.body.appendChild(dial);

  // height meter right edge
  const meter = document.createElement('div');
  meter.id = 'height-meter';
  meter.style.cssText = 'position:fixed;right:8px;top:50%;transform:translateY(-50%);width:16px;height:40vh;background:rgba(0,0,0,0.35);border:1px solid rgba(255,255,255,0.4);border-radius:4px;z-index:6;pointer-events:none;overflow:hidden;';
  const fill = document.createElement('div');
  fill.id = 'height-fill';
  fill.style.cssText = 'position:absolute;bottom:0;left:0;right:0;height:0%;background:linear-gradient(180deg,#7fff7f,#2ecc71);border-radius:3px;';
  meter.appendChild(fill);
  const goal = document.createElement('div');
  goal.id = 'height-goal';
  goal.style.cssText = 'position:absolute;left:-4px;right:-4px;top:0;height:2px;background:#ffd700;box-shadow:0 0 6px #ffd700;';
  meter.appendChild(goal);
  document.body.appendChild(meter);

  return {
    update({ tiltDeg, dives, seaLevel, height, targetHeight, diveCountdown }) {
      const dc = (diveCountdown !== undefined) ? diveCountdown : 0;
      panel.innerHTML = `Tilt: ${tiltDeg.toFixed(1)}°<br/>Dives: ${dives}<br/>Sea: ${seaLevel.toFixed ? seaLevel.toFixed(1) : seaLevel}<br/>Next dive: ${Math.ceil(dc)}s<br/>Height: ${height}`;
      // needle rotation: 0 tilt -> 0deg (up), 25deg -> 90deg
      const ang = Math.min(90, (tiltDeg / 25) * 90);
      needle.style.transform = `translateX(-50%) rotate(${ang}deg)`;
      // height fill
      const maxH = targetHeight || (seaLevel + 24);
      const pct = Math.min(100, Math.max(0, (height / maxH) * 100));
      fill.style.height = pct + '%';
      goal.style.top = '2%';
    },
  };
}