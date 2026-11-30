// Hotbar: SVG block icons drawn by us, name, count and weight per slot.
const ICONS = {
  basalt: '<path d="M5 15 L8 6 L16 5 L20 13 L17 20 L8 19 Z" fill="#2a2a32" stroke="#4a4a58" stroke-width="1.2"/><path d="M9 11 L15 10" stroke="#5a5a70" stroke-width="1"/>',
  stone: '<path d="M4 13 L7 6 L17 6 L20 14 L16 20 L7 19 Z" fill="#7a7670" stroke="#b0aaa0" stroke-width="1.2"/>',
  driftwood: '<rect x="6" y="4" width="12" height="16" rx="2" fill="#7a5230" stroke="#b98a58" stroke-width="1.2"/><path d="M6 9 H18 M6 14 H18 M6 19 H18" stroke="#5a3a20" stroke-width="1"/>',
  moss: '<rect x="4" y="10" width="16" height="10" rx="2" fill="#6a4a2a"/><path d="M5 11 Q9 5 13 10 Q17 4 20 10" fill="#a0d746"/>',
  sand: '<rect x="4" y="8" width="16" height="12" rx="3" fill="#d8c088" stroke="#f0dca8" stroke-width="1.2"/><circle cx="9" cy="13" r="1" fill="#b8a070"/><circle cx="15" cy="16" r="1" fill="#b8a070"/>',
  brass: '<path d="M5 8 H19 L21 16 L12 21 L3 16 Z" fill="#b8860b" stroke="#ffd27f" stroke-width="1.4"/><circle cx="12" cy="14" r="3" fill="#ffd27f" opacity=".5"/>',
  lantern: '<rect x="8" y="6" width="8" height="12" rx="2" fill="#ffd27f" stroke="#fff2c0" stroke-width="1.2"/><rect x="10" y="3" width="4" height="3" fill="#8a6a2a"/><circle cx="12" cy="12" r="3" fill="#fff6d0"/>',
  coral: '<path d="M12 20 V10 M12 14 L7 9 M12 16 L17 10 M12 11 L9 6" stroke="#ff6b6b" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  'float-moss': '<ellipse cx="12" cy="13" rx="9" ry="5" fill="#6fe8c0" opacity="0.85"/><ellipse cx="10" cy="11" rx="4" ry="2" fill="#c8fff0"/>',
  crate: '<rect x="4" y="5" width="16" height="15" rx="2" fill="#d9a441" stroke="#f0c96a" stroke-width="1.4"/><path d="M4 11 H20 M11 5 V20" stroke="#7a5a1a" stroke-width="1.6"/>',
  leaves: '<path d="M12 4 Q20 8 18 18 Q10 20 6 12 Q8 6 12 4Z" fill="#2f8f6f"/><path d="M12 5 V18" stroke="#1c5b46" stroke-width="1.2"/>',
};

const WEIGHT_COLORS = { good: '#5BE39B', warn: '#FFB347', danger: '#FF5A5F' };

export function blockIcon(name, size = 26) {
  const key = String(name || '').toLowerCase();
  const body = ICONS[key] || '<rect x="5" y="5" width="14" height="14" rx="3" fill="#55606d" stroke="#8fa3b8"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

export function createHotbar(container) {
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:5px;padding:8px;background:rgba(9,14,22,0.80);border:1px solid rgba(255,255,255,0.12);border-radius:12px;backdrop-filter:blur(6px);z-index:7;pointer-events:none;font-family:var(--font);';
  (container || document.body).appendChild(root);
  const slots = [];
  return {
    root,
    ensure(n) {
      while (slots.length < n) {
        const slot = document.createElement('div');
        slot.style.cssText = 'width:70px;height:74px;border-radius:9px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;position:relative;transition:background .12s,border-color .12s;';
        const idx = document.createElement('div');
        idx.style.cssText = 'position:absolute;top:3px;left:5px;font:700 9px/1 var(--font);color:#8FA3B8;letter-spacing:.08em;';
        idx.textContent = String(slots.length + 1);
        const icon = document.createElement('div');
        icon.style.cssText = 'line-height:0;margin-top:4px;';
        const name = document.createElement('div');
        name.style.cssText = 'font:700 9px/1.1 var(--font);letter-spacing:.04em;color:#F2F5F8;text-transform:uppercase;white-space:nowrap;';
        const meta = document.createElement('div');
        meta.style.cssText = 'font:700 9px/1.15 var(--font);color:#8FA3B8;font-variant-numeric:tabular-nums;white-space:nowrap;';
        slot.append(idx, icon, name, meta);
        root.appendChild(slot);
        slots.push({ slot, icon, name, meta, key: '', count: null, weight: null, selected: null });
      }
    },
    setSlot(i, { name, count, weight, selected, available }) {
      this.ensure(i + 1);
      const s = slots[i];
      const key = name + '|' + count + '|' + weight;
      if (s.key !== key) {
        s.key = key;
        s.icon.innerHTML = blockIcon(name);
        s.icon.style.opacity = count > 0 ? '1' : '0.35';
        s.name.textContent = name;
        const wtxt = `${weight > 0 ? weight : weight < 0 ? weight : 0} t`;
        s.meta.textContent = count > 0 ? `×${count} · ${wtxt}` : (available || '×0');
        s.meta.style.color = count > 0 ? (weight >= 4 ? '#FFB347' : '#8FA3B8') : '#5c6b7a';
      }
      if (s.selected !== selected) {
        s.selected = selected;
        s.slot.style.borderColor = selected ? 'rgba(255,200,87,0.85)' : 'rgba(255,255,255,0.12)';
        s.slot.style.background = selected ? 'rgba(255,200,87,0.16)' : 'rgba(255,255,255,0.04)';
        s.slot.style.boxShadow = selected ? '0 0 0 1px rgba(255,200,87,0.5), 0 4px 14px rgba(255,200,87,0.25)' : 'none';
      }
    },
    setVisible(v) { root.style.display = v ? 'flex' : 'none'; },
    slots,
  };
}
export default createHotbar;
