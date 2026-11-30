// VOYAGE panel: leg, route dots, build orders with ticks and rewards.
import { LEGS } from '../campaign/voyage-route.js';

export function createVoyagePanel() {
  const root = document.createElement('div');
  root.className = 'keel-panel';
  root.style.cssText = 'position:absolute;left:20px;top:20px;width:300px;';
  root.innerHTML = `
    <div class="keel-label">VOYAGE</div>
    <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:8px;">
      <div data-legno class="keel-value" style="font-size:30px;color:#FFC857;">LEG 1 / 8</div>
      <div data-legname style="font:800 13px/1 var(--font);letter-spacing:.14em;color:#F2F5F8;">SHALLOWS</div>
    </div>
    <div data-dots style="display:flex;gap:5px;margin-bottom:12px;"></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;">
      <div class="keel-label" style="margin:0;">BUILD ORDERS</div>
      <div data-count style="font:800 13px/1 var(--font);color:#FFC857;font-variant-numeric:tabular-nums;">0 / 3</div>
    </div>
    <div data-orders style="margin-top:6px;display:flex;flex-direction:column;gap:6px;"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:9px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.10);">
      <div class="keel-label" style="margin:0;font-size:11px;">STARS</div>
      <div data-stars style="font:800 15px/1 var(--font);letter-spacing:2px;color:#FFC857;">☆☆☆</div>
    </div>`;
  const dots = root.querySelector('[data-dots]');
  const dotEls = LEGS.map((leg, i) => {
    const d = document.createElement('div');
    d.style.cssText = 'flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,0.14);';
    d.title = leg.name;
    dots.appendChild(d);
    return d;
  });
  const orderEls = [];
  const ordersBox = root.querySelector('[data-orders]');
  for (let i = 0; i < 3; i++) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-start;gap:7px;font:600 12px/1.25 var(--font);color:#F2F5F8;';
    const tick = document.createElement('span');
    tick.style.cssText = 'flex:0 0 14px;height:14px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);font:900 10px/13px var(--font);text-align:center;color:#0b0f14;margin-top:1px;';
    const txt = document.createElement('span');
    txt.style.cssText = 'flex:1;';
    const rew = document.createElement('span');
    rew.style.cssText = 'font:800 11px/1.3 var(--font);color:#8FA3B8;';
    row.append(tick, txt, rew);
    ordersBox.appendChild(row);
    orderEls.push({ tick, txt, rew });
  }
  const legNo = root.querySelector('[data-legno]');
  const legName = root.querySelector('[data-legname]');
  const countEl = root.querySelector('[data-count]');
  const starsEl = root.querySelector('[data-stars]');

  return {
    el: root,
    update({ leg = 0, orders = [], stars = 0 } = {}) {
      legNo.textContent = `LEG ${leg + 1} / 8`;
      legName.textContent = (LEGS[leg] && LEGS[leg].name) || 'THE ABYSS';
      dotEls.forEach((d, i) => {
        const done = i < leg;
        const cur = i === leg;
        d.style.background = done ? 'rgba(255,200,87,0.85)' : cur ? '#F2F5F8' : 'rgba(255,255,255,0.14)';
        d.style.boxShadow = cur ? '0 0 8px rgba(255,255,255,0.6)' : 'none';
      });
      const done = orders.filter((o) => o.done).length;
      countEl.textContent = `${done} / ${orders.length || 3}`;
      orders.forEach((o, i) => {
        const row = orderEls[i];
        if (!row) return;
        row.txt.textContent = o.text;
        row.txt.style.color = o.done ? '#8FA3B8' : '#F2F5F8';
        row.txt.style.textDecoration = o.done ? 'line-through' : 'none';
        row.rew.textContent = `+${o.reward}`;
        row.rew.style.color = o.done ? '#5BE39B' : '#8FA3B8';
        row.tick.textContent = o.done ? '✓' : '';
        row.tick.style.background = o.done ? '#5BE39B' : 'transparent';
        row.tick.style.borderColor = o.done ? '#5BE39B' : 'rgba(255,255,255,0.25)';
      });
      starsEl.innerHTML = [0, 1, 2].map((i) => `<span style="color:${i < stars ? '#FFC857' : 'rgba(255,200,87,0.22)'}">★</span>`).join('');
    },
  };
}
export default createVoyagePanel;
