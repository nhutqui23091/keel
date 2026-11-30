// Hint pill above the hotbar.
export function createHintPill() {
  const el = document.createElement('div');
  el.className = 'keel-panel';
  el.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);padding:8px 16px;font:600 12px/1.3 var(--font);color:#F2F5F8;max-width:760px;white-space:nowrap;text-align:center;display:none;';
  document.body.appendChild(el);
  return { el, show(t) { el.textContent = t; el.style.display = 'block'; }, hide() { el.style.display = 'none'; } };
}
export default createHintPill;
