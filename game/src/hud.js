// HUD: lightweight DOM overlay showing tilt, dives, sea level, height and keel gauge.
export function createHud() {
  const el = document.createElement('div');
  el.id = 'hud';
  el.style.cssText = 'position:fixed;top:12px;left:12px;color:#e6f2ff;font:13px/1.4 monospace;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.35);padding:6px 10px;border-radius:6px;pointer-events:none;z-index:6;min-width:220px;';
  document.body.appendChild(el);

  const text = document.createElement('div');
  el.appendChild(text);

  const gauge = document.createElement('div');
  gauge.style.cssText = 'margin-top:6px;position:relative;width:200px;height:14px;background:linear-gradient(to right,#2ecc71 0%,#2ecc71 60%,#f1c40f 60%,#f1c40f 80%,#e74c3c 80%,#e74c3c 100%);border-radius:4px;overflow:hidden;border:1px solid #fff;';
  const needle = document.createElement('div');
  needle.style.cssText = 'position:absolute;top:-2px;width:3px;height:18px;background:#fff;left:50%;transform:translateX(-50%);box-shadow:0 0 4px #000;';
  gauge.appendChild(needle);
  el.appendChild(gauge);

  return {
    update({ tiltDeg, dives, seaLevel, height }) {
      text.textContent = `Tilt: ${tiltDeg.toFixed(1)}°  Dives: ${dives}  Sea: ${seaLevel}  Height: ${height}`;
      const pct = Math.min(100, (tiltDeg / 25) * 100);
      needle.style.left = `${pct}%`;
    },
  };
}