// Voxel giant: the living island-back. A wide mottled-teal shell sits under the
// island with its rim just below the waterline, so a ring of creature is always
// visible around the rock. A proper head with brow, snout, jaw, barnacles and one
// glowing mood eye surfaces at the front; two flippers and a tail fin break the
// water at the sides and back. update() drives breathing, blink, head-turn,
// paddle and the dive lift.
import * as THREE from '../../vendor/three.module.min.js';

const SHELL_R = 31;

export function createGiant({ scene }) {
  const group = new THREE.Group();
  group.name = 'giant';
  // turn the creature so its head surfaces at the front-right of the island
  group.rotation.y = -0.7;

  // mottled teal skin texture
  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 48; skinCanvas.height = 48;
  const sk = skinCanvas.getContext('2d');
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const v = 0.76 + Math.random() * 0.24;
      const band = (y % 9 < 2) ? 0.86 : 1.0;
      const r = Math.round(30 * v * band), g = Math.round(148 * v * band), b = Math.round(112 * v * band);
      sk.fillStyle = `rgb(${r},${g},${b})`;
      sk.fillRect(x, y, 1, 1);
    }
  }
  const skinTex = new THREE.CanvasTexture(skinCanvas);
  skinTex.magFilter = THREE.NearestFilter;
  skinTex.minFilter = THREE.NearestFilter;
  skinTex.colorSpace = THREE.SRGBColorSpace;
  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, color: 0xffffff, roughness: 0.82, emissive: 0x1d5340, emissiveIntensity: 0.18 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xcfe0cf, roughness: 0.92, emissive: 0x3f7263, emissiveIntensity: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e4337, roughness: 0.95 });

  // ---- shell: a flattened dome whose equator sits just under the waves ------
  const domeGeo = new THREE.SphereGeometry(SHELL_R, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, skinMat);
  dome.position.set(0, -1.7, 0);
  dome.scale.set(1, 0.40, 1);
  group.add(dome);

  // dark rim along the waterline so the shell edge reads
  const rim = new THREE.Mesh(new THREE.TorusGeometry(SHELL_R - 0.2, 0.55, 6, 64), darkMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -1.7;
  group.add(rim);

  // pale belly under the shell
  const bellyGeo = new THREE.SphereGeometry(SHELL_R * 0.93, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.position.set(0, -1.7, 0);
  belly.scale.set(1, 0.36, 1);
  group.add(belly);

  // barnacle crust along the waterline
  const barnacleGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + Math.sin(i * 3.7) * 0.06;
    const r = SHELL_R - 1.2 - (i % 3) * 0.9;
    const bn = new THREE.Mesh(barnacleGeo, darkMat);
    const sy = -1.7 - 0.40 * Math.sqrt(Math.max(0, SHELL_R * SHELL_R - r * r));
    bn.position.set(Math.cos(a) * r, sy + 0.45 + (i % 4) * 0.22, Math.sin(a) * r);
    bn.rotation.y = a;
    group.add(bn);
  }

  // ---- head at the front (+z) ----------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 0.4, SHELL_R + 2);
  head.scale.setScalar(1.9);
  group.add(head);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 4.2), skinMat);
  neck.position.set(0, 1.2, 2.4);
  head.add(neck);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 6), skinMat);
  cranium.position.set(0, 5.2, 1.2);
  head.add(cranium);
  // brow ridge over the eye
  const brow = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.9, 1.1), darkMat);
  brow.position.set(0, 8.0, 2.9);
  head.add(brow);
  // snout: two stacked boxes so it steps down to the jaw
  const snout = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 3.4), skinMat);
  snout.position.set(0, 3.6, 4.6);
  head.add(snout);
  const snoutTip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 1.4), skinMat);
  snoutTip.position.set(0, 4.2, 6.4);
  head.add(snoutTip);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.9, 3.8), darkMat);
  jaw.position.set(0, 2.2, 4.4);
  head.add(jaw);
  const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.12, 3.9), new THREE.MeshBasicMaterial({ color: 0x0a1a16 }));
  mouthLine.position.set(0, 2.68, 4.4);
  head.add(mouthLine);
  // nostrils
  const nostrilGeo = new THREE.BoxGeometry(0.45, 0.35, 0.3);
  for (const sx of [-1, 1]) {
    const n = new THREE.Mesh(nostrilGeo, darkMat);
    n.position.set(sx * 1.1, 5.2, 7.05);
    head.add(n);
  }
  // barnacles on cheek and jaw
  for (let i = 0; i < 9; i++) {
    const bn = new THREE.Mesh(barnacleGeo, darkMat);
    const side = i % 2 ? 1 : -1;
    bn.position.set(side * (2.8 + (i % 3) * 0.4), 2.6 + (i % 4) * 0.9, 2 + (i % 3) * 1.6);
    head.add(bn);
  }
  // one glowing eye in a dark socket, facing +z
  const socket = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.0, 0.8), darkMat);
  socket.position.set(-1.5, 5.9, 4.2);
  head.add(socket);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe93d });
  const eye = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.3, 12, 24), eyeMat);
  eye.position.set(-1.5, 5.9, 4.7);
  head.add(eye);
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x101418 });
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), irisMat);
  pupil.position.set(-1.5, 5.9, 4.85);
  head.add(pupil);
  const eyeLight = new THREE.PointLight(0xffdd44, 3.6, 20, 2);
  eyeLight.position.set(-1.5, 6.2, 6.4);
  head.add(eyeLight);
  // dorsal ridge running back over the skull
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4 - i * 0.2, 1.1), darkMat);
    spike.position.set(0, 8.4 - i * 0.15, 0.4 - i * 1.4);
    head.add(spike);
  }

  // ---- flippers ------------------------------------------------------------
  const flipperGeo = new THREE.BoxGeometry(11, 1.1, 4.6);
  const flipperL = new THREE.Mesh(flipperGeo, skinMat);
  flipperL.position.set(SHELL_R - 6, -1.8, 8);
  flipperL.rotation.set(0, -0.5, -0.22);
  group.add(flipperL);
  const flipperR = new THREE.Mesh(flipperGeo, skinMat);
  flipperR.position.set(-(SHELL_R - 6), -1.8, 8);
  flipperR.rotation.set(0, 0.5, 0.22);
  group.add(flipperR);

  // ---- tail ---------------------------------------------------------------
  const tail = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 4), skinMat);
  tail.position.set(0, 0.4, -(SHELL_R - 5));
  group.add(tail);
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(6, 2.0, 3.2), skinMat);
  tail2.position.set(0, 1.2, -(SHELL_R + 2));
  group.add(tail2);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.5, 7), skinMat);
  fin.position.set(0, 3.4, -(SHELL_R + 7));
  group.add(fin);
  const finTip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 3.4), skinMat);
  finTip.position.set(0, 7.6, -(SHELL_R + 7));
  group.add(finTip);

  const parts = [dome, belly, cranium, brow, snout, snoutTip, jaw, socket, eye, pupil, flipperL, flipperR, tail, tail2, fin, finTip];
  const boxes = parts.map(() => new THREE.Box3());
  function updateBoxes() {
    group.updateMatrixWorld(true);
    parts.forEach((m, i) => boxes[i].setFromObject(m, true));
  }
  updateBoxes();

  const mouthBase = mouthLine.material.color.clone();
  let blinkT = Math.random() * 3;
  function update(t, dt, opts) {
    opts = opts || {};
    const seaLevel = (opts.seaLevel != null) ? opts.seaLevel : -2;
    const mood = opts.mood || 'DOZING';
    const diveT = Math.max(0, seaLevel + 2); // how far the tide has climbed

    // head turn and nod
    const nod = Math.sin(t * 0.4) * 0.12;
    const turn = Math.sin(t * 0.23) * 0.22 + (mood === 'BUCKING' ? Math.sin(t * 7) * 0.05 : 0);
    head.rotation.y = turn + 0.95;
    head.rotation.x = nod;
    head.position.y = diveT * 0.9 + Math.sin(t * 0.6) * 0.12;
    head.position.z = SHELL_R - 2 + diveT * 0.15;
    jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 0.5)) * 0.05 + (mood === 'DIVING' ? 0.1 : 0);

    // breathing
    const br = 1 + Math.sin(t * 0.6) * 0.014;
    dome.scale.set(br, 0.40 * br, br);
    belly.scale.set(br, 0.36 * br, br);

    // paddle + tail swish
    const paddle = Math.sin(t * 1.4) * 0.28;
    flipperL.rotation.z = -0.22 + paddle;
    flipperR.rotation.z = 0.22 - paddle;
    flipperL.position.y = -1.8 + diveT * 0.7 + Math.sin(t * 1.4) * 0.2;
    flipperR.position.y = -1.8 + diveT * 0.7 - Math.sin(t * 1.4) * 0.2;
    const swish = Math.sin(t * 0.5 + 1) * 0.18;
    tail.rotation.y = swish; tail2.rotation.y = swish * 1.3; fin.rotation.y = swish * 1.6; finTip.rotation.y = swish * 1.6;
    tail.position.y = 0.4 + diveT * 0.5; tail2.position.y = 1.2 + diveT * 0.5;
    fin.position.y = 3.4 + diveT * 0.4; finTip.position.y = 7.6 + diveT * 0.4;

    // blink
    blinkT += dt;
    if (blinkT > 3.1 + (mood === 'DOZING' ? 1.6 : 0)) blinkT = 0;
    const blink = blinkT < 0.12;
    eye.scale.y = blink ? 0.12 : 1;
    pupil.scale.y = blink ? 0.12 : 1;

    // mood colour: ember when listing, teal when diving, gold otherwise
    if (mood === 'BUCKING') eyeMat.color.setHex(0xff5a5f);
    else if (mood === 'DIVING') eyeMat.color.setHex(0x4fd1c5);
    else if (mood === 'RESTLESS') eyeMat.color.setHex(0xffb347);
    else eyeMat.color.setHex(0xffe93d);
    eyeLight.color.copy(eyeMat.color);
    eyeLight.intensity = mood === 'BUCKING' ? 5.2 : 3.6;
    mouthLine.material.color.copy(mouthBase);

    updateBoxes();
  }

  scene.add(group);
  return { group, boxes, update, updateBoxes };
}

export default createGiant;
