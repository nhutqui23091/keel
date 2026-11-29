// KEEL entry point: lit 3D scene, generated island (chunked), ocean, sky, controls, loop.
import * as THREE from '../vendor/three.module.min.js';
import { generateIsland } from './world-gen.js';
import { createChunkMesher } from './chunk-mesher.js';
import { createPlayerControls } from './player-controls.js';
import { updateTilt, checkCapsize } from './keel-balance.js';
import { createDiveTide } from './dive-tide.js';
import { createHud } from './hud.js';
import { createAudio } from './audio-synth.js';
import { createScreens } from './screens.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x87b6d8, 0.012);

// sky gradient
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 2; skyCanvas.height = 256;
const sctx = skyCanvas.getContext('2d');
const grad = sctx.createLinearGradient(0, 0, 256, 0);
grad.addColorStop(0, '#1e3a5f');
grad.addColorStop(0.4, '#5a8fc2');
grad.addColorStop(1, '#cfe9ff');
sctx.fillStyle = grad; sctx.fillRect(0, 0, 2, 256);
const skyTex = new THREE.CanvasTexture(skyCanvas);
scene.background = skyTex;

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam ? +seedParam : Math.floor(Math.random() * 1e9);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

// lights
const hemi = new THREE.HemisphereLight(0xbfdfff, 0x2a4a2a, 0.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2cc, 1.25);
sun.position.set(40, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.near = 1; sc.far = 200; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70;
scene.add(sun);

// world
const world = generateIsland({ seed, radius: 28 });
const mesher = createChunkMesher(world);
mesher.buildAll();
const islandRoot = mesher.group;
scene.add(islandRoot);

// ocean with waves
const seaSeg = 80;
const seaGeo = new THREE.PlaneGeometry(320, 320, seaSeg, seaSeg);
const seaMat = new THREE.MeshStandardMaterial({ color: 0x1e6fa8, roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.82 });
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.rotation.x = -Math.PI / 2;
sea.position.y = -2;
sea.receiveShadow = true;
scene.add(sea);
const seaVerts = seaGeo.attributes.position;

const tide = createDiveTide();
const hud = createHud();
const audio = createAudio();
const screens = createScreens();
screens.show('<h1>KEEL</h1><p>Click to lock mouse. WASD move, Space jump, Shift sprint. LMB mine, RMB place. 1-8 hotbar.</p>');

const player = createPlayerControls({ camera, canvas, world, islandRoot, mesher, getSeaLevel: () => tide.seaLevel });

let last = performance.now();
let started = false;
window.addEventListener('click', () => { if (!started) { started = true; audio.resume(); screens.hide(); } });

function maxHeight() {
  let m = 0;
  for (const k of world.blocks.keys()) { const y = +k.split(',')[1]; if (y + 1 > m) m = y + 1; }
  return m;
}

let t = 0;
let frame = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;

  for (let i = 0; i < seaVerts.count; i++) {
    const x = seaVerts.getX(i);
    const y = seaVerts.getY(i);
    const w = Math.sin(x * 0.08 + t * 1.1) * 0.35 + Math.sin(y * 0.09 + t * 0.85) * 0.25 + Math.sin((x + y) * 0.05 + t * 0.6) * 0.15;
    seaVerts.setZ(i, w);
  }
  seaVerts.needsUpdate = true;
  if (frame % 4 === 0) seaGeo.computeVertexNormals();
  frame++;

  if (started) {
    const td = tide.update(dt);
    sea.position.y = td.seaLevel + Math.sin(t * 0.5) * 0.1;
    const { tiltDeg } = updateTilt(world, islandRoot, dt);
    if (tiltDeg > 15 && Math.random() < 0.02) audio.creak();
    if (checkCapsize(tiltDeg)) {
      screens.show('<h1>CAPSIZED</h1><p>Refresh to retry.</p>');
      started = false;
    }
    hud.update({ tiltDeg, dives: td.dives, seaLevel: td.seaLevel, height: maxHeight() });
    player.update(dt);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});