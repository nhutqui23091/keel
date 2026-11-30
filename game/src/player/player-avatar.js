// The keeper: a small voxel islander with a driftwood coat, a brass-hooked
// lantern and a pick. Built in island-local space so it rides the tilt with the
// world. Only shown in third person (V).
import * as THREE from '../../vendor/three.module.min.js';

export function createAvatar({ parent }) {
  const group = new THREE.Group();
  group.name = 'keeper';

  const coat = new THREE.MeshStandardMaterial({ color: 0xb0783f, roughness: 0.9, emissive: 0x2a1c0c });
  const coatDark = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.95 });
  const sash = new THREE.MeshStandardMaterial({ color: 0xf2e6c6, roughness: 0.85, emissive: 0x3a3226, emissiveIntensity: 0.5 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b088, roughness: 0.8 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.95 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8951e, roughness: 0.45, metalness: 0.4, emissive: 0x3a2600, emissiveIntensity: 0.6 });
  const hood = new THREE.MeshStandardMaterial({ color: 0xf0aa3c, roughness: 0.85, emissive: 0x3a2606, emissiveIntensity: 0.4 });

  // legs (pivot at hip so they can swing)
  const legL = new THREE.Group(); legL.position.set(-0.16, 0.62, 0);
  const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.26), coatDark);
  legLMesh.position.y = -0.31; legL.add(legLMesh);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.36), boot);
  bootL.position.set(0, -0.62, 0.04); legL.add(bootL);
  group.add(legL);
  const legR = legL.clone(); legR.position.x = 0.16; group.add(legR);

  // torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.66, 0.4), coat);
  torso.position.y = 0.98;
  group.add(torso);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.44), brass);
  belt.position.y = 0.74;
  group.add(belt);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.34), coatDark);
  collar.position.y = 1.3;
  group.add(collar);

  // head + hood
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.4), skin);
  head.position.y = 1.52;
  group.add(head);
  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.48), hood);
  hoodMesh.position.y = 1.72;
  group.add(hoodMesh);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.62), hood);
  brim.position.set(0, 1.62, 0.06);
  group.add(brim);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.2), coatDark);
  pack.position.set(0, 1.02, -0.3);
  group.add(pack);
  // a pale sash across the chest, so the keeper separates from the island at 768 px
  const sashMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.42), sash);
  sashMesh.position.set(0, 1.06, 0.01);
  sashMesh.rotation.z = 0.22;
  group.add(sashMesh);
  // soft warm fill so the keeper never silhouettes into a black blob at dusk
  const fill = new THREE.PointLight(0xffd9a0, 1.9, 4.4, 2);
  fill.position.set(0, 1.15, -0.28);
  group.add(fill);

  // arms (pivot at shoulder)
  const armL = new THREE.Group(); armL.position.set(-0.4, 1.24, 0);
  const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.2), coat);
  armLMesh.position.y = -0.27; armL.add(armLMesh);
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.2), skin);
  handL.position.y = -0.56; armL.add(handL);
  // lantern hanging from the left hand
  const lantern = new THREE.Group();
  lantern.position.set(0, -0.72, 0.02);
  const lanternBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), brass);
  lantern.add(lanternBody);
  const lanternCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), new THREE.MeshBasicMaterial({ color: 0xffe6a0 }));
  lanternCore.position.z = 0.02;
  lantern.add(lanternCore);
  const lanternGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.4, 'rgba(255,190,90,0.4)'); g.addColorStop(1, 'rgba(255,160,50,0)');
      x.fillStyle = g; x.fillRect(0, 0, 48, 48);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  lanternGlow.scale.setScalar(1.5);
  lantern.add(lanternGlow);
  const lanternLight = new THREE.PointLight(0xffc46a, 5.0, 12, 2);
  lantern.add(lanternLight);
  armL.add(lantern);
  group.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.4, 1.24, 0);
  const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.2), coat);
  armRMesh.position.y = -0.27; armR.add(armRMesh);
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.2), skin);
  handR.position.y = -0.56; armR.add(handR);
  // pick
  const pick = new THREE.Group();
  pick.position.set(0, -0.6, 0.04);
  const haft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.66), new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
  haft.position.z = 0.2;
  pick.add(haft);
  const headPick = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), brass);
  headPick.position.set(0, 0.16, 0.48);
  headPick.rotation.x = 0.5;
  pick.add(headPick);
  armR.add(pick);
  group.add(armR);

  group.scale.setScalar(0.95);
  parent.add(group);

  let phase = 0;
  let mineSwing = 0;
  let lastPos = new THREE.Vector3();
  let moving = 0;

  function update(dt, { pos, yaw, mining, visible }) {
    if (pos) {
      const speed = pos.distanceTo(lastPos) / Math.max(dt, 1e-4);
      moving += ((speed > 0.4 ? 1 : 0) - moving) * Math.min(1, dt * 8);
      lastPos.copy(pos);
      group.position.copy(pos);
    }
    if (yaw != null) group.rotation.y = yaw + Math.PI;
    phase += dt * (6.2 * moving + 1.2);
    const swing = Math.sin(phase) * 0.55 * moving;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.6;
    // right arm: idle sway, or a full mining swing
    if (mining) mineSwing += dt * 11;
    else mineSwing += (0 - mineSwing) * Math.min(1, dt * 6);
    armR.rotation.x = -swing * 0.4 + (mining ? Math.sin(mineSwing) * 1.25 - 0.4 : 0);
    armR.rotation.z = mining ? 0.12 : 0.04;
    group.position.y += moving * Math.abs(Math.sin(phase * 2)) * 0.035;
    if (visible != null) group.visible = visible;
  }

  return { group, update };
}

export default createAvatar;
