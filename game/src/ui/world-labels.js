// World labels: DOM labels projected from 3D positions (ghost, crates, giant bubble).
import * as THREE from '../../vendor/three.module.min.js';

const SW = 1280, SH = 720;

export function createWorldLabels({ camera, islandRoot }) {
  const layer = document.createElement('div');
  layer.style.cssText = `position:fixed;left:0;top:0;width:${SW}px;height:${SH}px;pointer-events:none;overflow:hidden;z-index:6;font-family:var(--font);transform-origin:top left;`;
  document.body.appendChild(layer);
  function rescale() {
    const k = Math.min(window.innerWidth / SW, window.innerHeight / SH);
    layer.style.zoom = String(k);
    layer.style.left = Math.max(0, (window.innerWidth - SW * k) / 2) + 'px';
    layer.style.top = Math.max(0, (window.innerHeight - SH * k) / 2) + 'px';
  }
  rescale();
  window.addEventListener('resize', rescale);

  function makeLabel() {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:0;top:0;transform:translate(-50%,-100%);background:rgba(9,14,22,0.86);border:1px solid rgba(255,255,255,0.16);border-radius:9px;padding:5px 9px;font:700 12px/1.2 var(--font);letter-spacing:.06em;color:#F2F5F8;white-space:nowrap;display:none;box-shadow:0 4px 14px rgba(0,0,0,0.45);';
    layer.appendChild(el);
    return el;
  }

  const ghostEl = makeLabel();
  ghostEl.style.borderColor = 'rgba(255,200,87,0.7)';
  const bubbleEl = makeLabel();
  bubbleEl.style.font = '800 13px/1.25 var(--font)';
  bubbleEl.style.background = 'rgba(79,209,197,0.92)';
  bubbleEl.style.color = '#08211d';
  bubbleEl.style.borderColor = 'rgba(200,255,240,0.8)';

  const crateEls = new Map();
  const v = new THREE.Vector3();
  let ghost = null;
  let bubble = null;
  let crates = [];

  function project(local, out) {
    v.copy(local);
    islandRoot.localToWorld(v);
    v.project(camera);
    out.x = (v.x * 0.5 + 0.5) * SW;
    out.y = (-v.y * 0.5 + 0.5) * SH;
    out.ok = v.z < 1 && v.z > -1;
    return out;
  }
  const p = { x: 0, y: 0, ok: false };

  return {
    layer,
    setGhost(text, color, localPos) {
      if (!text || !localPos) { ghost = null; ghostEl.style.display = 'none'; return; }
      ghost = { text, color, local: localPos.clone ? localPos.clone() : { x: localPos.x, y: localPos.y, z: localPos.z } };
      ghostEl.textContent = text;
      ghostEl.style.display = 'block';
      ghostEl.style.borderColor = color || 'rgba(255,200,87,0.7)';
      ghostEl.style.color = '#fff';
    },
    hideGhost() { ghost = null; ghostEl.style.display = 'none'; },
    setBubble(text, localPos, color) {
      if (!text || !localPos) { bubble = null; bubbleEl.style.display = 'none'; return; }
      bubble = { text, local: localPos.clone ? localPos.clone() : localPos };
      bubbleEl.textContent = text;
      bubbleEl.style.display = 'block';
      bubbleEl.style.background = color || 'rgba(79,209,197,0.92)';
    },
    hideBubble() { bubble = null; bubbleEl.style.display = 'none'; },
    setCrates(list) {
      crates = list || [];
      const seen = new Set();
      for (const c of crates) {
        const key = c.key;
        seen.add(key);
        let el = crateEls.get(key);
        if (!el) { el = makeLabel(); el.style.borderColor = 'rgba(255,200,87,0.55)'; crateEls.set(key, el); }
        if (el.textContent !== c.text) el.textContent = c.text;
        el.style.display = 'block';
      }
      for (const [key, el] of crateEls) {
        if (!seen.has(key)) { el.remove(); crateEls.delete(key); }
      }
    },
    update() {
      if (ghost && ghost.local) {
        project(ghost.local, p);
        ghostEl.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%,-120%)`;
        ghostEl.style.display = p.ok ? 'block' : 'none';
      }
      if (bubble && bubble.local) {
        project(bubble.local, p);
        bubbleEl.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%,-100%)`;
        bubbleEl.style.display = p.ok ? 'block' : 'none';
      }
      for (const c of crates) {
        const el = crateEls.get(c.key);
        if (!el) continue;
        const l = { x: c.x, y: c.y, z: c.z };
        project(l, p);
        el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%,-100%)`;
      }
    },
  };
}
export default createWorldLabels;
