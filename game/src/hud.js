// HUD: lightweight DOM overlay showing tilt, dives, sea level and height.
export function createHud() {
  const el = document.createElement('div');
  el.id = 'hud';
  el.style.cssText = 'position:fixed;top:12px;left:12px;color:#e6f2ff;font:13px/1.4 monospace;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.35);padding:6px 10px;border-radius:6px;pointer-events:none;';
  document.body.appendChild(el);
  return {
    update({ tiltDeg, dives, seaLevel, height }) {
      el.textContent = `Tilt: ${tiltDeg.toFixed(1)}°  Dives: ${dives}  Sea: ${seaLevel}  Height: ${height}`;
    },
  };
}