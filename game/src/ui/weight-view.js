// WEIGHT VIEW: hold TAB to tint every block by its torque (weight x lever arm).
// The legend below quotes the same numbers the tint is scaled to, so the colour
// bar, the port/starboard split and the lever arm always agree with the solver.
export function createWeightView(container) {
  const legend = document.createElement('div');
  legend.className = 'keel-panel';
  legend.style.cssText = `${container ? 'position:absolute;left:20px;top:284px;' : 'position:fixed;left:20px;top:284px;'}width:236px;padding:10px 13px 11px;display:none;pointer-events:none;font-family:var(--font);`;
  legend.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
    '<span style="font:700 12px/1 var(--font);letter-spacing:.14em;color:#F2F5F8;">WEIGHT VIEW</span>' +
    '<span data-lever style="font:700 12px/1 var(--font);color:#FFB347;font-variant-numeric:tabular-nums;">LEVER 0 m</span>' +
    '</div>' +
    '<div style="margin-top:7px;height:12px;border-radius:3px;border:1px solid rgba(255,255,255,0.16);' +
    'background:linear-gradient(90deg,#296BD8 0%,#A8D15A 50%,#FF4A4F 100%);"></div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:4px;font:600 10px/1.2 var(--font);color:#8FA3B8;font-variant-numeric:tabular-nums;">' +
    '<span data-tmin>0</span><span style="color:#F2F5F8;letter-spacing:.1em;">TORQUE t&middot;m</span><span data-tmax>0</span>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;margin-top:6px;font:700 10px/1.3 var(--font);color:#8FA3B8;letter-spacing:.04em;font-variant-numeric:tabular-nums;">' +
    '<span data-port>PORT +0 t</span><span data-star>STBD +0 t</span>' +
    '</div>';
  (container || document.body).appendChild(legend);

  const leverEl = legend.querySelector('[data-lever]');
  const minEl = legend.querySelector('[data-tmin]');
  const maxEl = legend.querySelector('[data-tmax]');
  const portEl = legend.querySelector('[data-port]');
  const starEl = legend.querySelector('[data-star]');
  const signed = (v) => (v >= 0 ? '+' : '\u2212') + Math.abs(Math.round(v)).toLocaleString('en-US');

  let on = false;
  function paint(info) {
    if (!info) return;
    const tmax = Math.max(1, info.tmax || 1);
    maxEl.textContent = Math.round(tmax).toLocaleString('en-US');
    minEl.textContent = '0';
    if (info.load) {
      leverEl.textContent = `LEVER ${Math.max(1, info.load.leverArm).toFixed(0)} m`;
      portEl.textContent = `PORT ${signed(info.load.port)} t`;
      starEl.textContent = `STBD ${signed(info.load.star)} t`;
    }
  }

  return {
    el: legend,
    get on() { return on; },
    set(active, mesher, info) {
      const next = !!active;
      if (next === on) return;
      on = next;
      legend.style.display = on ? 'block' : 'none';
      paint(info);
      if (mesher && mesher.setWeightView) {
        mesher.setWeightView(on, info || {});
        mesher.requestRebuildAll();
      }
    },
    sync(mesher, info) {
      paint(info);
      if (on && mesher && mesher.setWeightView) {
        mesher.setWeightView(true, info || {});
      }
    },
  };
}
export default createWeightView;
