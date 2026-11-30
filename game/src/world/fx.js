// Ambient FX for KEEL: drifting embers and spores, warm lantern halos, and life
// under the shelf (drifting jellyfish, circling fish schools). Everything is
// additive/transparent so it reads against the dusk sky and the dark sea.
import * as THREE from '../../vendor/three.module.min.js';
import { BLOCK } from '../block-types.js';

function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFx({ scene, world }) {
  const group = new THREE.Group();
  group.name = 'fx';
  scene.add(group);

  // ---- embers / spores rising around the island ----------------------------
  const EMBERS = 260;
  const ePos = new Float32Array(EMBERS * 3);
  const eCol = new Float32Array(EMBERS * 3);
  const eVel = new Float32Array(EMBERS);
  const ePh = new Float32Array(EMBERS);
  const warm = new THREE.Color(0xffc169);
  const cool = new THREE.Color(0x8ff0d8);
  for (let i = 0; i < EMBERS; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 9 + Math.random() * 30;
    ePos[i * 3] = Math.cos(a) * r;
    ePos[i * 3 + 1] = -3 + Math.random() * 44;
    ePos[i * 3 + 2] = Math.sin(a) * r;
    const c = Math.random() < 0.55 ? warm : cool;
    eCol[i * 3] = c.r; eCol[i * 3 + 1] = c.g; eCol[i * 3 + 2] = c.b;
    eVel[i] = 0.35 + Math.random() * 0.9;
    ePh[i] = Math.random() * 6.28;
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
  const eMat = new THREE.PointsMaterial({
    size: 0.55, map: glowTexture(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85, sizeAttenuation: true,
  });
  const embers = new THREE.Points(eGeo, eMat);
  embers.frustumCulled = false;
  group.add(embers);

  // ---- lantern halos (rebuilt when the world gains lanterns) --------------
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,240,190,1)', 'rgba(255,170,60,0)'),
    color: 0xffc45e, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.55,
  });
  const halos = new THREE.Group();
  group.add(halos);
  let haloScan = 0;
  function rebuildHalos() {
    while (halos.children.length) halos.remove(halos.children[0]);
    let n = 0;
    for (const [k, t] of world.blocks) {
      if (t !== BLOCK.LANTERN) continue;
      const [x, y, z] = k.split(',').map(Number);
      const s = new THREE.Sprite(haloMat);
      s.position.set(x + 0.5, y + 0.9, z + 0.5);
      s.scale.setScalar(3.4);
      halos.add(s);
      if (++n > 90) break;
    }
  }
  rebuildHalos();

  // ---- jellyfish ----------------------------------------------------------
  const jellies = [];
  const bellMat = new THREE.MeshBasicMaterial({
    color: 0x9fe8ff, transparent: true, opacity: 0.22,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const bellGeo = new THREE.SphereGeometry(1.3, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const tentMat = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  const tentGeo = new THREE.CylinderGeometry(0.045, 0.02, 2.6, 4);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const bell = new THREE.Mesh(bellGeo, bellMat);
    g.add(bell);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(210,255,255,1)', 'rgba(120,220,255,0)'),
      color: 0x9fe8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6,
    }));
    core.scale.setScalar(2.2);
    g.add(core);
    for (let t = 0; t < 5; t++) {
      const tn = new THREE.Mesh(tentGeo, tentMat);
      const a = (t / 5) * Math.PI * 2;
      tn.position.set(Math.cos(a) * 0.7, -1.4, Math.sin(a) * 0.7);
      tn.rotation.z = Math.cos(a) * 0.16;
      tn.rotation.x = Math.sin(a) * 0.16;
      g.add(tn);
    }
    jellies.push({ g, a: Math.random() * 6.28, r: 26 + Math.random() * 26, y: -6 - Math.random() * 8, ph: Math.random() * 6.28, spd: 0.05 + Math.random() * 0.06 });
    group.add(g);
  }

  // ---- fish schools -------------------------------------------------------
  const fishGeo = new THREE.BoxGeometry(0.55, 0.26, 0.85);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x2f7f74, roughness: 0.7, emissive: 0x0d4a44, emissiveIntensity: 0.7 });
  const schools = [];
  for (let s = 0; s < 3; s++) {
    const mesh = new THREE.InstancedMesh(fishGeo, fishMat, 14);
    mesh.frustumCulled = false;
    group.add(mesh);
    const members = [];
    for (let i = 0; i < 14; i++) {
      members.push({ off: (i / 14) * Math.PI * 2, rad: 3 + Math.random() * 3.4, bob: Math.random() * 6.28 });
    }
    schools.push({ mesh, members, r: 24 + s * 9, y: -4.5 - s * 2.2, spd: 0.14 + s * 0.04, ph: s * 2.1 });
  }
  const dummy = new THREE.Object3D();

  function update(t, dt, opts) {
    opts = opts || {};
    const seaLevel = (opts.seaLevel != null) ? opts.seaLevel : -2;

    // embers drift up and wrap around
    const pa = eGeo.attributes.position;
    for (let i = 0; i < EMBERS; i++) {
      let y = pa.getY(i) + eVel[i] * dt;
      if (y > 42) y = -4;
      pa.setY(i, y);
      pa.setX(i, pa.getX(i) + Math.sin(t * 0.6 + ePh[i]) * dt * 0.28);
      pa.setZ(i, pa.getZ(i) + Math.cos(t * 0.5 + ePh[i]) * dt * 0.28);
    }
    pa.needsUpdate = true;
    eMat.opacity = 0.6 + Math.sin(t * 1.2) * 0.12;

    // lantern halos breathe and rise with the tide
    for (let i = 0; i < halos.children.length; i++) {
      const s = halos.children[i];
      s.material.opacity = 0.42 + Math.sin(t * 2 + i * 1.7) * 0.12;
      s.scale.setScalar(3.2 + Math.sin(t * 1.6 + i) * 0.35);
    }
    haloScan += dt;
    if (haloScan > 3) { haloScan = 0; rebuildHalos(); }

    // jellyfish pulse and bob under the shelf
    for (const j of jellies) {
      j.a += j.spd * dt;
      const x = Math.cos(j.a) * j.r, z = Math.sin(j.a) * j.r;
      j.g.position.set(x, Math.max(seaLevel - 10, j.y + Math.sin(t * 0.5 + j.ph) * 0.9 + seaLevel * 0.2), z);
      const pulse = 1 + Math.sin(t * 1.5 + j.ph) * 0.12;
      j.g.scale.set(pulse, 1 + Math.sin(t * 1.5 + j.ph + 1) * 0.16, pulse);
      j.g.rotation.y = -j.a + 1.57;
    }

    // fish circle the island in loose rings
    for (const s of schools) {
      const base = t * s.spd + s.ph;
      for (let i = 0; i < s.members.length; i++) {
        const m = s.members[i];
        const a = base + m.off;
        dummy.position.set(Math.cos(a) * (s.r + Math.sin(t * 0.8 + m.bob) * 1.2), Math.max(seaLevel - 9, s.y + Math.sin(a * 3 + m.bob) * 0.7 + seaLevel * 0.15), Math.sin(a) * (s.r + Math.cos(t * 0.7 + m.bob) * 1.2));
        dummy.rotation.set(0, -a + Math.PI / 2, Math.sin(t * 2 + m.bob) * 0.2);
        dummy.updateMatrix();
        s.mesh.setMatrixAt(i, dummy.matrix);
      }
      s.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, update, rebuildHalos };
}

export default createFx;
