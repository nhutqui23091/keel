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
    alpha.push(0.34, 0.0);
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
  group.rotation.y = -1.45;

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
  // dark jade underside: the leviathan is a shell, not a pale hull
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0x2c6353, roughness: 0.92, emissive: 0x0d2a22, emissiveIntensity: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e4337, roughness: 0.95 });
  const scuteTex = shellTexture();
  bellyMat.map = scuteTex;
  bellyMat.needsUpdate = true;
  // the shell is dark jade: scutes, barnacles and moss read against the sea
  const shellMat = new THREE.MeshStandardMaterial({ map: scuteTex, color: 0x2f6b52, roughness: 0.9, emissive: 0x0a2019, emissiveIntensity: 0.22 });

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

  // ---- head at the front (+z): an ancient sea-turtle leviathan -------------
  // A wedge skull under a heavy brow, cream-jade jaw and throat plates, a mouth
  // line ending in a hooked beak, barnacled crown with kelp and moss, scute
  // plates down the nape, and one amber eye with a slit pupil under the brow.
  const head = new THREE.Group();
  head.position.set(0, 0.4, SHELL_R + 2);
  head.scale.setScalar(1.45);
  group.add(head);

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xd9ecdb, roughness: 0.88, emissive: 0x3c6a58, emissiveIntensity: 0.22 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x5fa83c, roughness: 0.95 });
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 0.95 });
  const barnMat = new THREE.MeshStandardMaterial({ color: 0xe8f0de, roughness: 0.8 });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0a1a16 });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0xffa528 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b1412 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xff4a4f });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xf2fff8, transparent: true, opacity: 0.78 });

  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || head).add(m);
    return m;
  }

  // neck: stepped courses, with scutes running down the nape into the water
  box(7.6, 2.2, 5.4, skinMat, 0, 1.0, 1.8);
  box(6.6, 2.0, 4.9, skinMat, 0, 2.7, 2.0);
  box(5.8, 1.9, 4.4, skinMat, 0, 4.2, 2.2);
  for (let i = 0; i < 4; i++) {
    box(3.9 - i * 0.55, 0.5, 1.1, i % 2 ? scuteMatDark : scuteMat, 0, 5.3 - i * 1.2, 0.1 - i * 0.4);
  }
  // cream-jade throat plates stepping down under the jaw
  box(4.4, 0.6, 1.2, creamMat, 0, 4.62, 3.5);
  box(5.2, 0.7, 1.6, creamMat, 0, 3.72, 2.6);
  box(6.0, 0.8, 1.9, creamMat, 0, 2.72, 1.7);

  // wedge skull: widest at the brow, narrowing and dropping into the snout
  const cranium = box(6.0, 3.2, 5.0, skinMat, 0, 6.4, 2.6);
  const snout = box(4.6, 2.1, 2.6, skinMat, 0, 5.9, 5.6);
  const snoutTip = box(3.4, 1.5, 1.6, skinMat, 0, 5.55, 7.2);
  const brow = box(6.4, 1.0, 2.4, skinMat, 0, 8.0, 4.0);
  box(6.2, 0.5, 1.8, darkMat, 0, 7.38, 4.15);

  // the jaw rides its own pivot so it can part
  const jaw = new THREE.Group();
  jaw.position.set(0, 4.9, 4.2);
  head.add(jaw);
  box(4.8, 0.9, 4.6, creamMat, 0, -0.45, 0.6, jaw);
  box(4.0, 0.6, 2.0, creamMat, 0, -0.5, 2.6, jaw);
  box(2.4, 0.55, 1.2, creamMat, 0, -0.42, 3.6, jaw);
  // hooked beak on the upper mandible, turning down over the jaw
  box(2.0, 0.62, 0.9, creamMat, 0, 5.05, 7.9);
  box(1.3, 0.5, 0.6, creamMat, 0, 4.66, 8.05);
  const mouthLine = box(4.9, 0.1, 4.5, slotMat, 0, 5.02, 4.7);

  // two nostril pits on the top of the snout, each with a raised rim behind
  for (const sx of [-1, 1]) {
    box(0.62, 0.18, 0.55, skinMat, sx * 0.98, 6.12, 7.1);
    box(0.42, 0.28, 0.38, slotMat, sx * 0.98, 6.18, 7.3);
  }

  // barnacle clusters, kelp strands and moss across the crown
  const barnSpots = [[-2.1, 8.3, 1.4], [1.5, 8.28, 1.9], [0.2, 8.36, 0.5], [2.3, 8.2, 3.1], [-1.3, 8.34, 3.4]];
  barnSpots.forEach(([x, y, z], i) => {
    box(0.38, 0.34, 0.38, barnMat, x, y, z);
    box(0.24, 0.26, 0.24, barnMat, x + 0.34, y + 0.1, z - 0.2);
    if (i % 2 === 0) box(0.2, 0.22, 0.2, barnMat, x - 0.28, y + 0.16, z + 0.24);
  });
  for (const [x, z, len, tilt] of [[2.55, 1.0, 3.0, 0.18], [-2.8, 1.6, 2.4, -0.22], [1.1, -0.7, 2.0, 0.1]]) {
    const k = box(0.2, len, 0.22, kelpMat, x, 8.2 - len / 2, z);
    k.rotation.z = tilt;
  }
  box(1.8, 0.18, 1.2, mossMat, -1.4, 8.5, 2.2);
  box(1.2, 0.16, 0.9, mossMat, 1.9, 8.46, 0.2);
  box(0.9, 0.16, 1.6, mossMat, 0.4, 8.5, 3.6);

  // the eye rides the left cheek, under the brow: amber iris, dark vertical
  // slit, a white glint. It sits proud of the skull so a side view reads it.
  const socket = box(0.6, 2.7, 2.9, darkMat, -3.0, 6.5, 3.7);
  const rim = box(0.5, 2.9, 3.1, rimMat, -3.12, 6.5, 3.7);
  rim.visible = false;
  const eye = box(0.3, 1.5, 1.7, irisMat, -3.2, 6.5, 3.8);
  const pupil = box(0.14, 1.3, 0.5, pupilMat, -3.35, 6.5, 3.8);
  box(0.1, 0.45, 0.45, glintMat, -3.36, 6.95, 3.3);
  const lid = box(0.42, 1.9, 2.3, skinMat, -3.22, 7.65, 3.7);
  const eyeLight = new THREE.PointLight(0xffa528, 3.6, 20, 2);
  eyeLight.position.set(-4.4, 6.5, 4.4);
  head.add(eyeLight);

  // foam collar where the neck meets the water, and a few drips off the jaw
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const f = box(0.9, 0.34, 0.55, foamMat, Math.cos(a) * 4.3, 0.55, 1.8 + Math.sin(a) * 2.7);
    f.rotation.y = -a;
  }
  const drips = [[-1.6, 4.3], [0.9, 5.2], [2.3, 3.6]].map(([x, z]) => box(0.16, 0.7, 0.16, foamMat, x, 3.1, z));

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

  const parts = [dome, belly, cranium, brow, jaw, socket, eye, pupil, lid, snout, snoutTip, flipperL, flipperR, tail, tail2, fin, finTip];
  const boxes = parts.map(() => new THREE.Box3());
  function updateBoxes() {
    group.updateMatrixWorld(true);
    parts.forEach((m, i) => boxes[i].setFromObject(m, true));
  }
  updateBoxes();

  // a scene can aim the skull without touching the rest of the creature
  let headYawBias = 0;
  let headLiftBias = 0;
  let headPitchBias = 0;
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
    head.rotation.y = turn + 0.95 + headYawBias + (opts.headYaw || 0);
    head.rotation.x = nod + headPitchBias;
    // the neck holds the skull clear of the swell: the leviathan carries its
    // head high even when the island is heeled hard over
    head.position.y = 5.6 + diveT * 0.9 + headLiftBias + (opts.headLift || 0) + Math.sin(t * 0.6) * 0.12;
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
    const blink = blinkT > 3.1 + (mood === 'DOZING' ? 1.6 : 0);
    if (blink) blinkT = 0;
    // the lid does the mood: half shut dozing, open restless, wide bucking
    let lidScale = 0.32, lidY = 7.86;
    if (mood === 'DOZING') { lidScale = 1.0; lidY = 7.35; }
    else if (mood === 'BUCKING') { lidScale = 0.18; lidY = 7.96; }
    if (blinkT < 0.12) { lidScale = 1.05; lidY = 6.55; }
    lid.scale.y = lidScale;
    lid.position.y = lidY;
    rim.visible = mood === 'BUCKING';

    const irisHex = mood === 'BUCKING' ? 0xff7a2a : 0xffa528;
    irisMat.color.setHex(irisHex);
    eyeLight.color.setHex(irisHex);
    eyeLight.intensity = mood === 'BUCKING' ? 5.4 : 3.6;
    mouthLine.material.color.copy(mouthBase);

    // drips fall from the jaw and the collar breathes with the swell
    drips.forEach((d, i) => {
      const cycle = (t * 0.9 + i * 0.37) % 1;
      d.position.y = 3.3 - cycle * 1.6;
      d.scale.y = 1 - cycle * 0.55;
    });

    // keep the foam on the level sea while the island rolls
    foam.rotation.x = -(opts.roll || 0);
    foam.rotation.z = -(opts.rollZ || 0);
    foam.position.y = seaLevel + 0.08;
    foam.material.uniforms.uTime.value = t;

    updateBoxes();
  }

  scene.add(group);
  return {
    group, boxes, update, updateBoxes, flipperSink, flippers: [flipperL, flipperR],
    setHeadYaw(v) { headYawBias = v; },
    setHeadLift(v) { headLiftBias = v; },
    setHeadPitch(v) { headPitchBias = v; },
  };
}

export default createGiant;
