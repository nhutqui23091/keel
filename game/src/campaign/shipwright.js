// The shipwright: spend salvaged brass on rig upgrades that make the keel
// steadier. Each purchase attaches a visible piece of rigging to the island.
import * as THREE from '../../vendor/three.module.min.js';

export const UPGRADES = [
  {
    id: 'outrigger', name: 'OUTRIGGER', cost: 3, blurb: 'Pontoons bite the swell. -7% list.',
  },
  {
    id: 'ballast', name: 'BALLAST KEEL', cost: 4, blurb: 'Stone under the spine. -7% list.',
  },
  {
    id: 'stormlamp', name: 'STORM LAMP', cost: 2, blurb: 'A mast lamp for the dark legs. +light.',
  },
];

export function createShipwright({ islandRoot }) {
  const root = document.createElement('div');
  root.className = 'keel-panel';
  root.style.cssText = 'position:absolute;left:20px;bottom:150px;width:296px;display:none;z-index:9;';
  root.innerHTML = `
    <div style="display:flex;align-items:baseline;justify-content:space-between;">
      <div class="keel-label" style="margin:0;">SHIPWRIGHT</div>
      <div data-brass style="font:800 20px/1 var(--font);color:#FFC857;">0 BRASS</div>
    </div>
    <div data-rows style="display:flex;flex-direction:column;gap:6px;margin-top:8px;"></div>
    <div style="font:600 11px/1.4 var(--font);color:rgba(242,245,248,0.55);margin-top:8px;">B · CLOSE · SALVAGE CRATES FOR BRASS</div>
  `;
  document.body.appendChild(root);
  const rowsEl = root.querySelector('[data-rows]');
  const brassEl = root.querySelector('[data-brass]');

  const bought = new Set();
  const visuals = new THREE.Group();
  visuals.name = 'shipwrightRig';
  islandRoot.add(visuals);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8951e, roughness: 0.45, metalness: 0.4 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xcbb994, roughness: 1 });

  function buildVisual(id) {
    if (id === 'outrigger') {
      for (const sx of [-1, 1]) {
        const pontoon = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 11), woodMat);
        pontoon.position.set(sx * 31, -1.6, 0);
        pontoon.castShadow = true;
        visuals.add(pontoon);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 0.9), woodMat);
        beam.position.set(0, 1.4, sx * 4);
        beam.rotation.y = Math.PI / 2;
        visuals.add(beam);
        const band = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.4, 11.1), brassMat);
        band.position.set(sx * 31, -0.7, 0);
        visuals.add(band);
      }
    } else if (id === 'ballast') {
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 4), woodMat);
        b.position.set(-8 + i * 4, -5.4, (i % 2 ? 3 : -3));
        b.rotation.y = i * 0.4;
        visuals.add(b);
      }
    } else if (id === 'stormlamp') {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 16, 6), woodMat);
      mast.position.set(-6, 12, 4);
      visuals.add(mast);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 0.3), woodMat);
      arm.position.set(-6, 19.4, 4);
      visuals.add(arm);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.9), new THREE.MeshBasicMaterial({ color: 0xffe6a0 }));
      lamp.position.set(-4.4, 18.6, 4);
      visuals.add(lamp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: (() => {
          const c = document.createElement('canvas'); c.width = c.height = 64;
          const x = c.getContext('2d');
          const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
          g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.35, 'rgba(255,190,90,0.35)'); g.addColorStop(1, 'rgba(255,170,60,0)');
          x.fillStyle = g; x.fillRect(0, 0, 64, 64);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
        })(),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.position.set(-4.4, 18.6, 4);
      glow.scale.setScalar(7);
      visuals.add(glow);
      const light = new THREE.PointLight(0xffc46a, 2.2, 26, 2);
      light.position.set(-4.4, 18.6, 4);
      visuals.add(light);
    }
  }

  let onBuyCb = null;
  let brass = 0;
  let open = false;

  function buttonFor(up) {
    if (bought.has(up.id)) {
      return `<button data-id="${up.id}" disabled style="font:800 11px/1 var(--font);letter-spacing:.08em;color:#5BE39B;background:rgba(91,227,155,0.14);border:1px solid rgba(91,227,155,0.5);border-radius:8px;padding:7px 10px;">OWNED</button>`;
    }
    const can = brass >= up.cost;
    return `<button data-id="${up.id}" ${can ? '' : 'disabled'} style="font:800 11px/1 var(--font);letter-spacing:.08em;color:${can ? '#10161d' : 'rgba(242,245,248,0.4)'};background:${can ? '#FFC857' : 'rgba(255,255,255,0.08)'};border:1px solid ${can ? '#FFC857' : 'rgba(255,255,255,0.14)'};border-radius:8px;padding:7px 10px;cursor:${can ? 'pointer' : 'default'};">BUY ${up.cost}</button>`;
  }

  function render() {
    brassEl.textContent = `${Math.floor(brass)} BRASS`;
    rowsEl.innerHTML = UPGRADES.map((up) => `
      <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid rgba(255,255,255,0.08);">
        <div style="flex:1;min-width:0;">
          <div style="font:900 12px/1.2 var(--font);letter-spacing:.06em;color:#F2F5F8;">${up.name}</div>
          <div style="font:600 10.5px/1.3 var(--font);color:rgba(242,245,248,0.6);margin-top:2px;">${up.blurb}</div>
        </div>
        ${buttonFor(up)}
      </div>`).join('');
    rowsEl.querySelectorAll('button[data-id]').forEach((b) => {
      b.addEventListener('click', () => buy(b.dataset.id));
    });
  }

  function buy(id) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up || bought.has(id) || brass < up.cost) return;
    brass -= up.cost;
    bought.add(id);
    buildVisual(id);
    render();
    if (onBuyCb) onBuyCb({ id, upgrade: up, owned: bought.size });
  }

  render();

  function setOpen(v) {
    open = !!v;
    root.style.display = open ? 'block' : 'none';
  }

  return {
    el: root,
    bought,
    visuals,
    get open() { return open; },
    get owned() { return bought.size; },
    toggle() { setOpen(!open); },
    close() { setOpen(false); },
    onBuy(fn) { onBuyCb = fn; },
    update({ brass: b, visible = true }) {
      brass = b != null ? b : brass;
      if (root.style.display === 'none' && !visible) return;
      render();
    },
  };
}

export default createShipwright;
