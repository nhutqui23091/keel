// Event banner: big outlined banners with numbers, at y190.
export function createEventBanner(container) {
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;left:50%;top:186px;transform:translateX(-50%);text-align:center;pointer-events:none;display:none;font-family:var(--font);white-space:nowrap;';
  const main = document.createElement('div');
  main.style.cssText = 'font:900 50px/1 var(--font);letter-spacing:2px;color:#F2F5F8;text-shadow:0 0 6px #000,0 0 6px #000,3px 3px 0 #000;-webkit-text-stroke:3px #10161d;';
  const sub = document.createElement('div');
  sub.style.cssText = 'margin-top:7px;display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(9,14,22,0.8);border:1px solid rgba(255,255,255,0.16);font:800 13px/1 var(--font);letter-spacing:.12em;color:#FFC857;';
  root.append(main, sub);
  (container || document.body).appendChild(root);
  let timer = 0;

  return {
    el: root,
    show(text, subText, seconds = 3.2, color) {
      main.textContent = text;
      main.style.color = color || '#F2F5F8';
      sub.textContent = subText || '';
      sub.style.display = subText ? 'inline-block' : 'none';
      root.style.display = 'block';
      timer = seconds;
      root.style.opacity = '1';
    },
    hide() { root.style.display = 'none'; timer = 0; },
    update(dt) {
      if (timer <= 0) return;
      timer -= dt;
      if (timer <= 0) { root.style.display = 'none'; return; }
      root.style.opacity = timer < 0.5 ? String(Math.max(0, timer / 0.5)) : '1';
    },
    get visible() { return root.style.display !== 'none'; },
  };
}
export default createEventBanner;
