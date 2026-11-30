// UI panel kit factory helpers per art bible.
export function panel(opts = {}) {
  const el = document.createElement('div');
  el.className = 'keel-panel';
  if (opts.id) el.id = opts.id;
  if (opts.x != null) el.style.left = opts.x + 'px';
  if (opts.y != null) el.style.top = opts.y + 'px';
  if (opts.w) el.style.width = opts.w + 'px';
  if (opts.style) Object.assign(el.style, opts.style);
  return el;
}
export function label(text) {
  const el = document.createElement('div');
  el.className = 'keel-label';
  el.textContent = text;
  return el;
}
export function value(text, cls) {
  const el = document.createElement('div');
  el.className = 'keel-value' + (cls ? ' ' + cls : '');
  el.textContent = text;
  return el;
}
export function bar(pct) {
  const wrap = document.createElement('div');
  wrap.className = 'keel-bar';
  const fill = document.createElement('span');
  fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
  wrap.appendChild(fill);
  return { wrap, fill };
}
export function pill(text, cls) {
  const el = document.createElement('div');
  el.className = 'keel-pill' + (cls ? ' ' + cls : '');
  el.textContent = text;
  return el;
}
export function keycap(text) {
  const el = document.createElement('span');
  el.className = 'keel-keycap';
  el.textContent = text;
  return el;
}
export function svgIcon(name, size = 18) {
  // minimal inline SVG icons
  const s = size;
  const icons = {
    weight: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#FFC857" stroke-width="2"><rect x="3" y="13" width="18" height="6" rx="1"/><path d="M6 13V9h12v4"/><circle cx="12" cy="6" r="2"/></svg>`,
    list: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#FFB347" stroke-width="2"><path d="M4 20 L12 4 L20 20"/><line x1="8" y1="14" x2="16" y2="14"/></svg>`,
    dive: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#4FD1C5" stroke-width="2"><path d="M4 6 Q12 14 20 6"/><path d="M4 18 Q12 10 20 18"/></svg>`,
    eye: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#FFC857" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="5"/><circle cx="12" cy="12" r="2.5" fill="#FFC857"/></svg>`,
  };
  const wrap = document.createElement('span');
  wrap.className = 'keel-svg';
  wrap.innerHTML = icons[name] || icons.weight;
  return wrap;
}
"