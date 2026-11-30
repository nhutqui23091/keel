// Voxel giant: the living island-back. A low scalloped shell with scute plates,
// barnacles and moss sits mostly under the waterline, its lip just breaking the
// surface inside a foam ring. A toothed head with one glowing mood eye surfaces
// at the front, and flippers and a tail fin break the water at the sides.
import * as THREE from '../../vendor/three.module.min.js';

const SHELL_R = 33;
const SEA = -2;

function shellTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#1d5a4a';
  x.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 420; i++) {
    const v = Math.random();
    x.fillStyle = v < 0.55 ? '#226a56' : v < 0.8 ? '#174a3d' : v < 0.93 ? '#2f7d63' : '#3d8f6e';
    x.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 32), 1, 1);
  }
  // scute ridges and growth lines
  for (let y = 3; y < 32; y += 7) {
    x.fillStyle = 'rgba(120,190,160,0.5)';
    x.fillRect(0, y, 64, 1);
    x.fillStyle = 'rgba(6,30,24,0.45)';
    x.fillRect(0, y + 1, 64, 1);
  }
  for (let i = 0; i < 18; i++) {
    x.fillStyle = 'rgba(12,42,34,0.5)';
    x.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 32), 2, 1);
  }
  // moss and barnacle specks on the top lip
  for (let i = 0; i < 90; i++) {
    x.fillStyle = Math.random() < 0.55 ? 'rgba(111,191,58,0.75)' : 'rgba(214,228,204,0.8)';
    x.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 9), 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A scalloped lip: inner ring on the shell, outer ring irregular and dipping
// under the surface. Only the high lobes break the water.
function scallopedLip(tex) {
  const N = 96;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const outR = SHELL_R + 1.4 * Math.sin(a * 9 + 0.7) + 0.9 * Math.sin(a * 15 + 2.3);
    const outY = SEA - 1.0 + 0.62 * Math.sin(a * 7 + 1.1) + 0.28 * Math.sin(a * 13 + 0.4);
    const inR = SHELL_R - 3.2;
    const inY = SEA + 1.15 + 0.2 * Math.sin(a * 5);
    pos.push(Math.cos(a) * inR, inY, Math.sin(a) * inR);
    pos.push(Math.cos(a) * outR, outY, Math.sin(a) * outR);
    uv.push(i / 6, 1); uv.push(i / 6, 0);
  }
  for (let i = 0; i < N; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
}

// foam where the shell meets the water, counter-rotated to stay level
function shellFoam() {
  const N = 120;
  const pos = [], alpha = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r0 = SHELL_R - 2.0 + 1.1 * Math.sin(a * 11 + 0.3);
    const r1 = SHELL_R + 1.8 + 1.5 * Math.sin(a * 9 + 0.7) + 0.9 * Math.sin(a * 15 + 2.3);
    pos.push(Math.cos(a) * r0, 0, Math.sin(a) * r0);
    pos.push(Math.cos(a) * r1, 0, Math.sin(a) * r1);
    alpha.push(0.72, 0.0);
  }
  for (let i = 0; i < N; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xf2fbf6) } },
    vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying float vA; void main(){ float s = 0.65 + 0.35 * sin(uTime * 1.7 + vA * 9.0); gl_FragColor = vec4(uColor, vA * s * 0.8); }',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

export function createGiant({ scene }) {
  const group = new THREE.Group();
  group.name = 'giant';
  group.rotation.y = -0.7;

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
  const scuteTex = shellTexture();
  const shellMat = new THREE.MeshStandardMaterial({ map: scuteTex, color: 0xbfe0d0, roughness: 0.9, emissive: 0x0d2a22, emissiveIntensity: 0.25 });

  // ---- shell: a low dome sunk under the waves, the lip just breaking --------
  const domeGeo = new THREE.SphereGeometry(SHELL_R, 44, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, shellMat);
  dome.position.set(0, SEA - 0.9, 0);
  dome.scale.set(1, 0.13, 1);
  group.add(dome);

  // scalloped top lip
  const lip = scallopedLip(scuteTex);
  group.add(lip);

  // scute plates riding the lip: irregular sizes, some awash, some dry
  const scuteGeo = new THREE.BoxGeometry(1, 1, 1);
  const scuteMat = new THREE.MeshStandardMaterial({ map: scuteTex, color: 0xd8efe2, roughness: 0.92 });
  const scuteMatDark = new THREE.MeshStandardMaterial({ map: scuteTex, color: 0x9dc4b2, roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.sin(i * 2.1) * 0.05;
    const r = SHELL_R - 1.2 - (i % 3) * 0.9;
    const w = 2.6 + (i % 4) * 0.55;
    const d = 2.0 + ((i * 3) % 5) * 0.32;
    const sc = new THREE.Mesh(scuteGeo, i % 3 === 0 ? scuteMatDark : scuteMat);
    sc.scale.set(w, 0.55 + (i % 3) * 0.18, d);
    sc.position.set(Math.cos(a) * r, SEA - 0.35 + 0.42 * Math.sin(a * 7 + 1.1) + (i % 4) * 0.22, Math.sin(a) * r);
    sc.rotation.set(0.06 * Math.sin(a * 3), -a + Math.PI / 2, 0.05 * Math.cos(i));
    group.add(sc);
    // barnacle cluster + moss patch on most scutes
    if (i % 2 === 0) {
      const barn = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), new THREE.MeshStandardMaterial({ color: 0xd9e4cf, roughness: 0.8 }));
      barn.position.set(Math.cos(a) * (r + 0.4) + Math.cos(a + 1.6) * 0.7, sc.position.y + 0.4, Math.sin(a) * (r + 0.4) + Math.sin(a + 1.6) * 0.7);
      group.add(barn);
    }
    if (i % 3 === 0) {
      const moss = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.7), new THREE.MeshStandardMaterial({ color: 0x4d8f34, roughness: 0.95 }));
      moss.position.set(Math.cos(a) * (r - 0.2) + Math.cos(a + 1.9) * 0.5, sc.position.y + 0.3, Math.sin(a) * (r - 0.2) + Math.sin(a + 1.9) * 0.5);
      group.add(moss);
    }
  }

  // pale belly under the shell
  const bellyGeo = new THREE.SphereGeometry(SHELL_R * 0.93, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.position.set(0, SEA - 2.4, 0);
  belly.scale.set(1, 0.34, 1);
  group.add(belly);

  // ---- head at the front (+z) ----------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 0.4, SHELL_R + 2);
  head.scale.setScalar(1.55);
  group.add(head);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 4.2), skinMat);
  neck.position.set(0, 1.2, 2.4);
  head.add(neck);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 6), skinMat);
  cranium.position.set(0, 5.2, 1.2);
  head.add(cranium);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.9, 1.1), darkMat);
  brow.position.set(0, 8.0, 2.9);
  head.add(brow);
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
  const nostrilGeo = new THREE.BoxGeometry(0.45, 0.35, 0.3);
  for (const sx of [-1, 1]) {
    const n = new THREE.Mesh(nostrilGeo, darkMat);
    n.position.set(sx * 1.1, 5.2, 7.05);
    head.add(n);
  }
  for (let i = 0; i < 9; i++) {
    const bn = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), darkMat);
    const side = i % 2 ? 1 : -1;
    bn.position.set(side * (2.8 + (i % 3) * 0.4), 2.6 + (i % 4) * 0.9, 2 + (i % 3) * 1.6);
    head.add(bn);
  }
  const socket = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.0, 0.8), darkMat);
  socket.position.set(-1.5, 5.9, 4.2);
  head.add(socket);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe93d });
  const eye = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.3, 12, 24), eyeMat);
  eye.position.set(-1.5, 5.9, 4.7);
  head.add(eye);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), new THREE.MeshBasicMaterial({ color: 0x101418 }));
  pupil.position.set(-1.5, 5.9, 4.85);
  head.add(pupil);
  const eyeLight = new THREE.PointLight(0xffdd44, 3.6, 20, 2);
  eyeLight.position.set(-1.5, 6.2, 6.4);
  head.add(eyeLight);
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4 - i * 0.2, 1.1), darkMat);
    spike.position.set(0, 8.4 - i * 0.15, 0.4 - i * 1.4);
    head.add(spike);
  }

  // ---- flippers ------------------------------------------------------------
  const flipperGeo = new THREE.BoxGeometry(11, 1.1, 4.6);
  const flipperL = new THREE.Mesh(flipperGeo, skinMat);
  flipperL.position.set(SHELL_R - 6, SEA - 0.4, 8);
  flipperL.rotation.set(0, -0.5, -0.22);
  group.add(flipperL);
  const flipperR = new THREE.Mesh(flipperGeo, skinMat);
  flipperR.position.set(-(SHELL_R - 6), SEA - 0.4, 8);
  flipperR.rotation.set(0, 0.5, 0.22);
  group.add(flipperR);

  // ---- tail ---------------------------------------------------------------
  const tail = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 4), skinMat);
  tail.position.set(0, SEA + 0.2, -(SHELL_R - 5));
  group.add(tail);
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(6, 2.0, 3.2), skinMat);
  tail2.position.set(0, SEA + 1.0, -(SHELL_R + 2));
  group.add(tail2);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.5, 7), skinMat);
  fin.position.set(0, SEA + 3.2, -(SHELL_R + 7));
  group.add(fin);
  const finTip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 3.4), skinMat);
  finTip.position.set(0, SEA + 7.4, -(SHELL_R + 7));
  group.add(finTip);

  // foam at the shell's waterline, kept level while the island rolls
  const foam = shellFoam();
  foam.renderOrder = 3;
  foam.position.y = SEA + 0.08;
  group.add(foam);

  const parts = [dome, belly, cranium, brow, snout, snoutTip, jaw, socket, eye, pupil, flipperL, flipperR, tail, tail2, fin, finTip];
  const boxes = parts.map(() => new THREE.Box3());
  function updateBoxes() {
    group.updateMatrixWorld(true);
    parts.forEach((m, i) => boxes[i].setFromObject(m, true));
  }
  updateBoxes();

  const mouthBase = mouthLine.material.color.clone();
  const flipperSink = { L: 0, R: 0 };
  let blinkT = Math.random() * 3;
  function update(t, dt, opts) {
    opts = opts || {};
    const seaLevel = (opts.seaLevel != null) ? opts.seaLevel : SEA;
    const mood = opts.mood || 'DOZING';
    const diveT = Math.max(0, seaLevel - SEA);

    const nod = Math.sin(t * 0.4) * 0.12;
    const turn = Math.sin(t * 0.23) * 0.22 + (mood === 'BUCKING' ? Math.sin(t * 7) * 0.05 : 0);
    head.rotation.y = turn + 0.95 + (opts.headYaw || 0);
    head.rotation.x = nod;
    head.position.y = diveT * 0.9 + (opts.headLift || 0) + Math.sin(t * 0.6) * 0.12;
    head.position.z = SHELL_R - 2 + diveT * 0.15;
    jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 0.5)) * 0.05 + (mood === 'DIVING' ? 0.1 : 0);

    const br = 1 + Math.sin(t * 0.6) * 0.014;
    dome.scale.set(br, 0.13 * br, br);
    belly.scale.set(br, 0.34 * br, br);

    const paddle = Math.sin(t * 1.4) * 0.28;
    flipperL.rotation.z = -0.22 + paddle;
    flipperR.rotation.z = 0.22 - paddle;
    flipperL.position.y = SEA - 0.4 - flipperSink.L + Math.sin(t * 1.4) * 0.2;
    flipperR.position.y = SEA - 0.4 - flipperSink.R - Math.sin(t * 1.4) * 0.2;
    const swish = Math.sin(t * 0.5 + 1) * 0.18;
    tail.rotation.y = swish; tail2.rotation.y = swish * 1.3; fin.rotation.y = swish * 1.6; finTip.rotation.y = swish * 1.6;
    tail.position.y = SEA + 0.2 + diveT * 0.5; tail2.position.y = SEA + 1.0 + diveT * 0.5;
    fin.position.y = SEA + 3.2 + diveT * 0.4; finTip.position.y = SEA + 7.4 + diveT * 0.4;

    blinkT += dt;
    if (blinkT > 3.1 + (mood === 'DOZING' ? 1.6 : 0)) blinkT = 0;
    const blink = blinkT < 0.12;
    eye.scale.y = blink ? 0.12 : 1;
    pupil.scale.y = blink ? 0.12 : 1;

    if (mood === 'BUCKING') eyeMat.color.setHex(0xff5a5f);
    else if (mood === 'DIVING') eyeMat.color.setHex(0x4fd1c5);
    else if (mood === 'RESTLESS') eyeMat.color.setHex(0xffb347);
    else eyeMat.color.setHex(0xffe93d);
    eyeLight.color.copy(eyeMat.color);
    eyeLight.intensity = mood === 'BUCKING' ? 5.2 : 3.6;
    mouthLine.material.color.copy(mouthBase);

    // keep the foam on the level sea while the island rolls
    foam.rotation.x = -(opts.roll || 0);
    foam.rotation.z = -(opts.rollZ || 0);
    foam.position.y = seaLevel + 0.08;
    foam.material.uniforms.uTime.value = t;

    updateBoxes();
  }

  scene.add(group);
  return { group, boxes, update, updateBoxes, flipperSink, flippers: [flipperL, flipperR] };
}

export default createGiant;
