// WEIGHT VIEW: hold TAB to tint every block by how much it pushes the list.
export function createWeightView() {
  const legend = document.createElement('div');
  legend.className = 'keel-panel';
  legend.style.cssText = 'position:fixed;left:50%;top:76px;transform:translateX(-50%);padding:8px 16px;display:none;align-items:center;gap:10px;z-index:8;pointer-events:none;';
  legend.innerHTML =
    '<span style="font:700 12px/1 var(--font);letter-spacing:.14em;color:#F2F5F8;">WEIGHT VIEW</span>' +
    '<span style="width:14px;height:14px;border-radius:4px;background:#FF5A5F;display:inline-block;"></span>' +
    '<span style="font:600 12px/1 var(--font);color:#8FA3B8;">red tips</span>' +
    '<span style="width:14px;height:14px;border-radius:4px;background:#4FD1C5;display:inline-block;"></span>' +
    '<span style="font:600 12px/1 var(--font);color:#8FA3B8;">blue balances</span>';
  document.body.appendChild(legend);
  let on = false;
  return {
    el: legend,
    get on() { return on; },
    set(active, mesher, info) {
      const next = !!active;
      if (next === on) return;
      on = next;
      legend.style.display = on ? 'flex' : 'none';
      if (mesher && mesher.setWeightView) {
        mesher.setWeightView(on, info || {});
        mesher.requestRebuildAll();
      }
    },
    sync(mesher, info) {
      if (on && mesher && mesher.setWeightView) {
        mesher.setWeightView(true, info || {});
      }
    },
  };
}
export default createWeightView;
