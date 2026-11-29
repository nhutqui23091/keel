// Screens: title and game-over overlays.
export function createScreens() {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font:22px sans-serif;background:rgba(8,16,28,0.6);z-index:10;backdrop-filter:blur(2px);text-align:center;padding:20px;';
  document.body.appendChild(overlay);
  function show(html) { overlay.innerHTML = html; overlay.style.display = 'flex'; }
  function hide() { overlay.style.display = 'none'; }
  return { show, hide, overlay };
}