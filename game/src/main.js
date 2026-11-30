// KEEL entry point: lit 3D scene, generated island (chunked), ocean, sky, controls, loop.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, BLOCKS, colorsOf, isSolid, weightOf } from './block-types.js';
import { generateIsland } from './world-gen.js';
import { createChunkMesher } from './chunk-mesher.js';
import { createPlayerControls } from './player-controls.js';
import { updateTilt, checkCapsize, shedLooseBlock, resetKeel, forceTilt, setTiltSensitivity, initWorldTotals, markDirty, computeCenterOfMass, getTilt } from './keel-balance.js';
import { createDiveTide } from './dive-tide.js';
import { createHud } from './ui/hud.js';
import { createTitleScreen } from './ui/title-screen.js';
import { createWeightView } from './ui/weight-view.js';
import { createWorldLabels } from './ui/world-labels.js';
import { createCreatureMood } from './creature/creature-mood.js';
import { createBuildOrders } from './campaign/build-orders.js';
import { LEGS, legName } from './campaign/voyage-route.js';
import { createAudio } from './audio-synth.js';
import { createScreens } from './screens.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xf0c8a0, 0.006);

// dusk sky gradient
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 2; skyCanvas.height = 512;
const sctx = skyCanvas.getContext('2d');
const grad = sctx.createLinearGradient(0, 0, 0, 512);
grad.addColorStop(0, '#ffd27f');
grad.addColorStop(0.3, '#ff9a5a');
grad.addColorStop(0.6, '#e07a5a');
grad.addColorStop(1, '#6a4a6a');
sctx.fillStyle = grad; sctx.fillRect(0, 0, 2, 512);
const skyTex = new THREE.CanvasTexture(skyCanvas);
scene.background = skyTex;

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
const difficultyParam = params.get('difficulty') || 'open';
const seedParam = params.get('seed');
const today = new Date();
const dailySeed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
const randomSeed = Math.floor(Math.random() * 1e9);
let loadedSeed;
if (shotParam) loadedSeed = 12345;
else if (seedParam) loadedSeed = +seedParam;
else loadedSeed = dailySeed;
let seed = loadedSeed;

const DIFFICULTIES = {
  calm: { name: 'CALM WATERS', diveBase: 180, diveDec: 20, diveMin: 90, driftMult: 0.5, tiltSens: 0.6 },
  open: { name: 'OPEN SEA', diveBase: 120, diveDec: 15, diveMin: 60, driftMult: 1.0, tiltSens: 1.0 },
  storm: { name: 'STORM', diveBase: 75, diveDec: 10, diveMin: 45, driftMult: 2.0, tiltSens: 1.4 },
};
let currentDifficulty = difficultyParam in DIFFICULTIES ? difficultyParam : 'open';
let selectedDifficulty = currentDifficulty;
let selectedSeedType = seedParam ? 'random' : 'daily';
let selectedSeed = (selectedSeedType === 'daily') ? dailySeed : (seedParam ? +seedParam : randomSeed);
if (shotParam) { selectedSeed = 12345; selectedSeedType = 'daily'; }
let loadedDifficulty = currentDifficulty;
setTiltSensitivity(DIFFICULTIES[currentDifficulty].tiltSens);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

const hemi = new THREE.HemisphereLight(0xffb088, 0x2a3a4a, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd2a0, 1.35);
sun.position.set(50, 40, -20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.near = 1; sc.far = 200; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70;
scene.add(sun);

const world = generateIsland({ seed, radius: 28 });
const mesher = createChunkMesher(world);
mesher.buildAll();
const islandRoot = mesher.group;
scene.add(islandRoot);
world.seaLevel = -2;

// teal sea with foam
const seaSeg = 96;
const seaGeo = new THREE.PlaneGeometry(360, 360, seaSeg, seaSeg);
const seaMat = new THREE.MeshStandardMaterial({ color: 0x2aa8c8, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.86 });
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.rotation.x = -Math.PI / 2;
sea.position.y = -2;
sea.receiveShadow = true;
scene.add(sea);
const seaVerts = seaGeo.attributes.position;

// foam band at the shoreline, follows the tide
const foamGeo = new THREE.RingGeometry(24, 32, 64);
const foamMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
const foam = new THREE.Mesh(foamGeo, foamMat);
foam.rotation.x = -Math.PI / 2;
foam.position.y = -2;
scene.add(foam);

const tide = createDiveTide(DIFFICULTIES[currentDifficulty]);
const hud = createHud();
const audio = createAudio();
const screens = createScreens();
const titleScreen = createTitleScreen();
const weightView = createWeightView(hud.root);
const worldLabels = createWorldLabels({ camera, islandRoot });
const creatureMood = createCreatureMood();
const buildOrders = createBuildOrders(0);
window.weightView = weightView;

const tutorialEl = document.createElement('div');
tutorialEl.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);color:#fff;font:14px sans-serif;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.45);padding:8px 14px;border-radius:8px;z-index:7;pointer-events:none;display:none;';
document.body.appendChild(tutorialEl);
function updateTutorial() {
  if (gameState !== STATE.PLAYING) { tutorialEl.style.display = 'none'; return; }
  if (tutorialStep >= 4) { tutorialEl.style.display = 'none'; return; }
  tutorialEl.style.display = 'block';
  tutorialEl.textContent = tutorialHints[tutorialStep];
}

const banner = document.createElement('div');

// in-game hint bar (first 60s)
const hintBar = document.createElement('div');
hintBar.style.cssText = 'position:fixed;bottom:118px;left:50%;transform:translateX(-50%);max-width:92vw;background:rgba(8,16,28,0.8);border:2px solid rgba(255,255,255,0.55);border-radius:14px;padding:14px 26px;color:#fff;font:800 26px/1.2 sans-serif;text-shadow:0 2px 4px #000;text-align:center;z-index:7;pointer-events:none;display:none;';
hintBar.textContent = 'Every block weighs on the creature. Tilt past 35° and you capsize.';
document.body.appendChild(hintBar);

// capsize overlay: lightly dimmed, no blur
const capsizePanel = document.createElement('div');
capsizePanel.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:flex-end;flex-direction:column;padding-bottom:8vh;background:rgba(0,0,0,0.38);z-index:11;pointer-events:none;text-align:center;';
capsizePanel.innerHTML = '<div style="font:900 104px/1 var(--font);letter-spacing:2px;color:#ff3b3b;text-shadow:0 0 6px #000,0 4px 14px #000;-webkit-text-stroke:3px #10161d;">CAPSIZED</div><div id="capsize-stats" style="font:700 22px/1.5 var(--font);color:#fff;text-shadow:0 2px 4px #000;margin-top:14px;"></div><div style="font:800 16px/1 var(--font);letter-spacing:.14em;color:#ffc857;margin-top:18px;">PRESS R TO RESTART</div>';
document.body.appendChild(capsizePanel);
banner.style.cssText = 'position:fixed;top:18%;left:50%;transform:translateX(-50%);color:#fff;font:900 56px/1.05 sans-serif;text-shadow:0 0 6px #000,0 0 6px #000,2px 2px 10px #000;-webkit-text-stroke:2px #000;z-index:8;pointer-events:none;display:none;text-align:center;letter-spacing:2px;';
document.body.appendChild(banner);

// golden beam goal
const beamGeo = new THREE.CylinderGeometry(2.4, 2.4, 56, 24, 1, true);
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
const beamCoreGeo = new THREE.CylinderGeometry(0.9, 0.9, 56, 16, 1, true);
const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.96, side: THREE.DoubleSide });
const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
scene.add(beamCore);
const beamLight = new THREE.PointLight(0xffd700, 6, 90);
scene.add(beamLight);
const beam = new THREE.Mesh(beamGeo, beamMat);
scene.add(beam);
const ringGeo = new THREE.TorusGeometry(6, 0.35, 12, 48);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.6 });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = Math.PI / 2;
scene.add(ring);

// wave ring for dives
const waveGeo = new THREE.TorusGeometry(1, 0.05, 8, 128);
const waveMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 });
const waveRing = new THREE.Mesh(waveGeo, waveMat);
waveRing.rotation.x = Math.PI / 2;
scene.add(waveRing);

// creature: recognisable voxel head (snout + big glowing eye) at one end, tail at the other
const creature = new THREE.Group();
// pixel-noise skin texture so the creature is not one flat slab
const skinCanvas = document.createElement('canvas');
skinCanvas.width = 32; skinCanvas.height = 32;
const sk = skinCanvas.getContext('2d');
for (let y = 0; y < 32; y++) {
  for (let x = 0; x < 32; x++) {
    const v = 0.7 + Math.random() * 0.3;
    const band = (y % 8 < 2) ? 0.72 : 1.0;
    const r = Math.round(58 * v * band), g = Math.round(196 * v * band), b = Math.round(146 * v * band);
    sk.fillStyle = `rgb(${r},${g},${b})`;
    sk.fillRect(x, y, 1, 1);
  }
}
const skinTex = new THREE.CanvasTexture(skinCanvas);
skinTex.magFilter = THREE.NearestFilter;
skinTex.minFilter = THREE.NearestFilter;
skinTex.colorSpace = THREE.SRGBColorSpace;
const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, color: 0xffffff, roughness: 0.8, emissive: 0x2f7a58, emissiveIntensity: 0.55 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x163025, roughness: 0.95 });

// cranium, brow ridge, snout, jaw: stacked voxel boxes
const headGeo = new THREE.BoxGeometry(5, 4, 5);
const head = new THREE.Mesh(headGeo, skinMat);
head.position.set(28, 6, 0);
creature.add(head);
const browGeo = new THREE.BoxGeometry(0.7, 1.0, 5.1);
const brow = new THREE.Mesh(browGeo, darkMat);
brow.position.set(30.6, 7.6, 0);
creature.add(brow);
const snoutGeo = new THREE.ConeGeometry(1.5, 2, 4);
const snout = new THREE.Mesh(snoutGeo, skinMat);
snout.position.set(31, 5, 0);
snout.rotation.z = -Math.PI / 2;
creature.add(snout);
const jawGeo = new THREE.BoxGeometry(2.1, 0.6, 3.1);
const jaw = new THREE.Mesh(jawGeo, darkMat);
jaw.position.set(31, 4, 0);
creature.add(jaw);
// dark jaw line along the bottom of the head
const jawLineGeo = new THREE.BoxGeometry(2.2, 0.2, 3.2);
const jawLine = new THREE.Mesh(jawLineGeo, darkMat);
jawLine.position.set(31, 3.7, 0);
creature.add(jawLine);
// barnacles along the jaw line
for (let i = 0; i < 4; i++) {
  const bn = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), darkMat);
  bn.position.set(30.2 + i * 0.5, 3.7, (i % 2 === 0 ? 1.0 : -1.0));
  creature.add(bn);
}
const nostrilGeo = new THREE.BoxGeometry(0.2, 0.45, 0.45);
const nostrilL = new THREE.Mesh(nostrilGeo, darkMat);
nostrilL.position.set(32.1, 5.5, 0.8);
creature.add(nostrilL);
const nostrilR = new THREE.Mesh(nostrilGeo, darkMat);
nostrilR.position.set(32.1, 5.5, -0.8);
creature.add(nostrilR);
// one glowing eye set in a dark socket on the front face
const socketGeo = new THREE.BoxGeometry(0.8, 2.8, 2.8);
const socket = new THREE.Mesh(socketGeo, darkMat);
socket.position.set(30.6, 7.4, 0);
creature.add(socket);
const eyeGeo = new THREE.TorusGeometry(1.0, 0.25, 12, 24);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe93d });
const eye = new THREE.Mesh(eyeGeo, eyeMat);
eye.position.set(31.3, 7.4, 0);
eye.rotation.y = Math.PI / 2;
creature.add(eye);
const pupilGeo = new THREE.SphereGeometry(0.45, 12, 12);
const pupilMat = new THREE.MeshBasicMaterial({ color: 0x161616 });
const pupil = new THREE.Mesh(pupilGeo, pupilMat);
pupil.position.set(31.8, 7.4, 0);
creature.add(pupil);
const eyeLight = new THREE.PointLight(0xffdd44, 4.0, 18);
eyeLight.position.set(32.4, 7.4, 0);
creature.add(eyeLight);
// small fin behind the head
const headFinGeo = new THREE.BoxGeometry(0.6, 2.4, 2.4);
const headFin = new THREE.Mesh(headFinGeo, skinMat);
headFin.position.set(25.4, 6.4, 0);
creature.add(headFin);

// tail: long ridge of shrinking boxes running to the opposite end
const tailMat = skinMat;
const tail = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 2.6), tailMat);
tail.position.set(-23, 4.5, 0);
creature.add(tail);
const tail2 = new THREE.Mesh(new THREE.BoxGeometry(12, 2.0, 2.0), tailMat);
tail2.position.set(-35, 6, 0);
creature.add(tail2);
const finGeo = new THREE.BoxGeometry(1.4, 6.0, 6.0);
const fin = new THREE.Mesh(finGeo, tailMat);
fin.position.set(-44, 7, 0);
creature.add(fin);
scene.add(creature);

// Solid creature parts: world-space boxes refreshed once each rendered frame.
const creatureParts = [head, brow, snout, jaw, jawLine, socket, eye, pupil, headFin, tail, tail2, fin];
const creatureBoxes = creatureParts.map(() => new THREE.Box3());
function updateCreatureBoxes() {
  creature.updateMatrixWorld(true);
  for (let i = 0; i < creatureParts.length; i++) creatureBoxes[i].setFromObject(creatureParts[i], true);
}

// red tilt vignette, drawn above the canvas but below the HUD
const vignette = document.createElement('div');
vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(ellipse at center, rgba(160,0,0,0) 48%, rgba(190,20,20,0.85) 100%);';
document.body.appendChild(vignette);

const STATE = { TITLE: 'title', PLAYING: 'playing', PAUSED: 'paused', GAMEOVER: 'gameover', WIN: 'win' };
let gameState = STATE.TITLE;

let score = 0;
// score is always the sum of these four lines, shown on both end screens
const runStats = { height: 0, balance: 0, build: 0, crates: 0, time: 0 };
let inRedTilt = false;
let savedByMoss = false;
let best = +localStorage.getItem('keel_best_' + currentDifficulty) || 0;
let earlyLight = false;
let scoreTimer = 0;
let lastSeaFloor = Math.floor(world.seaLevel);
const initialHeight = world.maxHeight;
let maxTilt = 0;
let maxH = initialHeight;
let tutorialStep = 0;
const tutorialHints = ['Hint: hold LMB to mine a block', 'Hint: RMB / F to place a block', 'Hint: watch the keel gauge', 'Hint: reach the golden beam'];

function floatMossCount() {
  let n = 0;
  for (const [, t] of world.blocks) if (t === BLOCK.FLOAT_MOSS) n++;
  return n;
}

function badgesEarned() {
  return [
    { name: 'Steady Keel', ok: maxTilt <= 10, hint: 'never past 10\u00b0' },
    { name: 'Brass Hauler', ok: brassEarned >= 5, hint: '5 brass' },
    { name: 'Saved by Moss', ok: savedByMoss, hint: 'float-moss pulled you back' },
    { name: 'Early Light', ok: earlyLight, hint: 'light the spire before the 2nd dive' },
  ];
}

function breakdownHTML() {
  const row = (label, value) => `<div><span>${label}</span><b>+${value}</b></div>`;
  const badges = badgesEarned()
    .map((b) => `<span class="badge ${b.ok ? 'on' : 'off'}">${b.ok ? '\u2605' : '\u2606'} ${b.name}</span>`)
    .join('');
  return `<div class="breakdown">${row('Height', runStats.height)}${row('Balance', runStats.balance)}${row('Build', runStats.build)}${row('Crates', runStats.crates)}${row('Time', runStats.time)}<div class="breakdown-total"><span>Total</span><b>${Math.floor(score)}</b></div></div><div class="badges">${badges}</div>`;
}

function updateScoreUI() {
  const sv = document.getElementById('hud-score-val');
  if (sv) sv.textContent = Math.floor(score);
  const bv = document.getElementById('hud-score-best');
  if (bv) bv.textContent = 'BEST ' + best;
}
updateScoreUI();

function showPopup(text) {
  if (shotParam) return;
  const p = document.createElement('div');
  p.textContent = text;
  p.style.cssText = 'position:fixed;right:12px;top:80px;color:#7fff7f;font:16px monospace;text-shadow:0 1px 2px #000;z-index:7;pointer-events:none;';
  document.body.appendChild(p);
  let y = 80;
  const iv = setInterval(() => {
    y -= 1.2;
    p.style.top = y + 'px';
    p.style.opacity = String(Math.max(0, 1 - (80 - y) / 60));
    if (y < 20) { clearInterval(iv); p.remove(); }
  }, 16);
}

// salvage crates: 3-5 wash up on the rim after every dive, glowing and bobbing
const crateGlows = [];
let cratesOpened = 0;
let brassEarned = 0;

function placeCrateAt(x, z) {
  let y = 0;
  for (let yy = 30; yy >= 0; yy--) {
    if (isSolid(world.blocks.get(`${x},${yy},${z}`))) { y = yy + 1; break; }
  }
  if (isSolid(world.blocks.get(`${x},${y},${z}`))) return false;
  world.blocks.set(`${x},${y},${z}`, BLOCK.CRATE);
  world.rev = (world.rev || 0) + 1;
  markDirty(world, `${x},${y},${z}`, BLOCK.CRATE, 0);
  if (mesher && mesher.rebuildAt) mesher.rebuildAt(x, y, z);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.2, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xffd27f, transparent: true, opacity: 0.85 }),
  );
  glow.position.set(x + 0.5, y + 2.2, z + 0.5);
  glow.userData.baseY = y + 2.2;
  glow.userData.ph = Math.random() * 6.28;
  islandRoot.add(glow);
  crateGlows.push({ mesh: glow, key: `${x},${y},${z}` });
  return true;
}

function spawnSalvageCrates(count) {
  let placed = 0;
  for (let i = 0; i < count * 2 && placed < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = world.radius - 2 - Math.random() * 5;
    if (placeCrateAt(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r))) placed++;
  }
}

function removeCrateGlow(x, y, z) {
  const key = `${x},${y},${z}`;
  for (let i = crateGlows.length - 1; i >= 0; i--) {
    if (crateGlows[i].key === key) {
      islandRoot.remove(crateGlows[i].mesh);
      crateGlows.splice(i, 1);
    }
  }
}

function openCrate(x, y, z) {
  score += 75;
  runStats.crates += 75;
  cratesOpened++;
  brassEarned += 2;
  player.addInventory(5, 2);
  player.addInventory(6, 1);
  player.addInventory(8, 2);
  audio.crate();
  showPopup('+CRATE 75');
  updateScoreUI();
  removeCrateGlow(x, y, z);
}

const player = createPlayerControls({
  camera, canvas, world, islandRoot, mesher, creatureBoxes,
  getSeaLevel: () => tide.seaLevel,
  getTargetHeight: () => tide.seaLevel + 24,
  onWin: () => { if (gameState === STATE.PLAYING) winGame(); },
  showClickHint: !shotParam,
  worldLabels,
  uiLayer: hud.root,
  onWashedAshore: () => {
    score = Math.max(0, score - 20);
    updateScoreUI();
    showPopup('-20 WASHED ASHORE');
    audio.splash();
    const p = islandRoot.localToWorld(player.position.clone());
    waveRing.position.set(p.x, tide.seaLevel + 0.2, p.z);
    waveRing.scale.set(2, 2, 2);
    waveMat.opacity = 0.9;
  },
  onMine: (type, mx, my, mz) => {
    audio.tock();
    score += 2;
    runStats.build += 2;
    showPopup('+2');
    updateScoreUI();
    if (type === BLOCK.CRATE) openCrate(mx, my, mz);
    if (tutorialStep === 0) tutorialStep = 1;
  },
  onPlace: (type) => { audio.thunk(); score += 1; runStats.build += 1; showPopup('+1'); updateScoreUI(); if (tutorialStep === 1) tutorialStep = 2; if (type === BLOCK.LANTERN) lanternLit = true; },
});

// spawn on island edge, raised, looking across island toward sea
const spawnEdge = world.radius - 4;
const spawnH = (world.heights && world.heights.get(`${spawnEdge},0`)) || 10;
player.spawnAt(spawnEdge, spawnH + 3, 0, Math.PI / 4);

function renderTitle() {
  titleScreen.show({ seed: selectedSeed, best, difficulty: selectedDifficulty });
  titleScreen.el.querySelectorAll('[data-diff]').forEach((chip) => {
    const on = chip.dataset.diff === selectedDifficulty;
    chip.style.background = on ? '#FFC857' : 'rgba(0,0,0,0.35)';
    chip.style.color = on ? '#1a1a1a' : '#fff';
    chip.style.borderColor = on ? '#FFC857' : 'rgba(255,255,255,0.35)';
    chip.onclick = () => { selectedDifficulty = chip.dataset.diff; renderTitle(); };
  });
  const enter = titleScreen.el.querySelector('[data-enter]');
  if (enter) enter.onclick = () => startGame();
}

function startGame() {
  if (selectedSeed !== loadedSeed || selectedDifficulty !== loadedDifficulty) {
    location.href = location.pathname + '?seed=' + selectedSeed + '&difficulty=' + selectedDifficulty + (shotParam ? '&shot=' + shotParam : '');
    return;
  }
  titleScreen.hide();
  screens.hide();
  hud.root.style.display = 'block';
  gameState = STATE.PLAYING;
  audio.resume();
  audio.ambience();
}

renderTitle();
if (shotParam && shotParam !== '4') titleScreen.hide();

// screenshot scenes
window.__shotReady = false;
function hideHud() {
  hud.root.style.display = 'none';
  hud.hint.hide();
  hud.banner.hide();
}
let shotHud = null;
if (shotParam) {
  // fixed seeded scenes
  if (shotParam === '1' || shotParam === '2') {
    const gh = (world.heights && world.heights.get('0,0')) || 8;
    // goal spire at the beam
    for (let y = gh; y <= gh + 6; y++) {
      world.blocks.set(`0,${y},0`, (y === gh + 6) ? BLOCK.LANTERN : BLOCK.STONE);
    }
    // half-built leaning tower beside the beam
    for (let y = gh; y <= gh + 6; y++) world.blocks.set(`6,${y},0`, (y === gh + 6) ? BLOCK.BRASS : BLOCK.STONE);
    world.blocks.set(`5,${gh + 7},0`, BLOCK.BRASS);
    world.blocks.set(`4,${gh + 8},0`, BLOCK.LANTERN);
    mesher.buildAll();
    world.rev = (world.rev || 0) + 1;
    initWorldTotals(world);
  }
  if (shotParam === '1') {
    screens.hide();
    forceTilt(-17.8);
    placeCrateAt(26, 10);
    const gh2 = (world.heights && world.heights.get('0,0')) || 8;
    worldLabels.setGhost('BASALT \u00b7 5 t \u00b7 +2.8\u00b0 LIST', '#FF5A5F', { x: 20.5, y: gh2 + 7, z: 12.5 });
    worldLabels.setBubble('HRRMMM\u2026', { x: 27, y: 13, z: 0 });
    shotHud = {
      leg: 2, tiltDeg: 17.8, mood: 'RESTLESS',
      diveCountdown: 45, nextDiveInterval: 120,
      score: 2450, best: 1131, multiplier: 3, stars: 2,
      port: 312, starboard: 241,
      comX: 11, comZ: -5, tiltX: -0.31, tiltZ: 0.06,
      orders: [
        { text: 'Raise the spire to 24', target: 24, reward: 150, done: true },
        { text: 'Haul 3 brass crates', target: 3, reward: 100, done: true },
        { text: 'Keep the list under 18\u00b0 through a dive', target: 18, reward: 100, done: false },
      ],
      banner: { text: 'LISTING! +4.2\u00b0', sub: '3 BLOCKS LOST', color: '#FF5A5F', seconds: 99 },
    };
    camera.position.set(30, 28, 40);
    camera.lookAt(-2, 8, 0);
    gameState = STATE.PLAYING;
    player.spawnAt(spawnEdge, spawnH + 3, 0, Math.PI / 4);
    player.hideGhost();
  }
  if (shotParam === '2') {
    screens.hide();
    forceTilt(-20.5);
    vignette.style.opacity = '0';
    weightView.set(true, mesher, { tiltX: -0.36, tiltZ: 0.05, comX: 4, comZ: 0 });
    const debris = new THREE.Group();
    const pal2 = [0xd8c088, 0xff6b6b, 0xb8860b, 0x7a7670, 0x6a4a2a, 0x2a2a32];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: pal2[i % pal2.length], roughness: 0.9 }));
      m.scale.setScalar(1.5);
      m.position.set(21 - i * 2.2, 3.1 - i * 0.45, 13 - i * 1.1);
      m.rotation.set(i * 0.6, i * 1.1, i * 0.4);
      m.castShadow = true;
      debris.add(m);
    }
    scene.add(debris);
    camera.position.set(30, 30, 42);
    camera.lookAt(-2, 6, 0);
    shotHud = {
      leg: 3, tiltDeg: 20.5, mood: 'DIVING',
      diveCountdown: 96, nextDiveInterval: 120,
      score: 3180, best: 1131, multiplier: 1, stars: 1,
      port: 288, starboard: 265,
      comX: 4, comZ: 0, tiltX: -0.36, tiltZ: 0.05,
      orders: [
        { text: 'Raise the spire to 27', target: 27, reward: 150, done: true },
        { text: 'Keep the list under 18\u00b0 through a dive', target: 18, reward: 100, done: false },
        { text: 'Haul 3 brass crates', target: 3, reward: 100, done: false },
      ],
      banner: { text: 'THE KEEL DIVES', sub: 'LEG 4 \u00b7 STORM GATE', color: '#4FD1C5', seconds: 99 },
    };
    gameState = STATE.PLAYING;
    player.hideGhost();
    setTimeout(() => { if (window.tide) window.tide.forceDive(); }, 200);
  }
  if (shotParam === '3') {
    screens.hide();
    hideHud();
    player.setUiVisible(false);
    forceTilt(35);
    islandRoot.rotation.x = 52 * Math.PI / 180;
    maxTilt = 52;
    maxH = 23;
    runStats.height = 620;
    runStats.balance = 140;
    runStats.build = 80;
    runStats.crates = 150;
    runStats.time = 141;
    brassEarned = 6;
    savedByMoss = true;
    score = 1131;
    seed = 20261130;
    currentDifficulty = 'storm';
    earlyLight = true;
    updateScoreUI();
    // blocks tumbling off the rolled island
    const debris = new THREE.Group();
    const pal = [0x2a2a32, 0x7a7670, 0x7a5230, 0xd8c088, 0xb8860b, 0xff6b6b, 0x7fff7f];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: pal[i % pal.length], roughness: 0.9 }),
      );
      m.scale.setScalar(1.3);
      m.position.set(Math.cos(a) * (18 + (i % 4) * 5), 5 + (i % 6) * 2.6, Math.sin(a) * (16 + (i % 4) * 5));
      m.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      m.castShadow = true;
      debris.add(m);
    }
    scene.add(debris);
    mesher.buildAll();
    world.rev = (world.rev || 0) + 1;
    initWorldTotals(world);
    camera.position.set(46, 18, 34);
    camera.lookAt(0, 6, 0);
    vignette.style.opacity = '0.85';
    gameState = STATE.GAMEOVER;
    showCapsizePanel(47);
  }
  if (shotParam === '4') {
    hideHud();
    player.setUiVisible(false);
    best = 1131;
    updateScoreUI();
    renderTitle();
    gameState = STATE.TITLE;
  }
  if (shotParam === '5') {
    hideHud();
    player.setUiVisible(false);
    setTimeout(() => {
      maxH = 24; maxTilt = 6; brassEarned = 6; savedByMoss = true; earlyLight = true;
      runStats.height = 720; runStats.balance = 200; runStats.build = 120; runStats.crates = 225; runStats.time = 60;
      score = 1325; seed = 20261130; currentDifficulty = 'storm'; updateScoreUI();
      gameState = STATE.WIN;
      screens.show(`<h1>SPIRE LIT</h1><p class="end-line">Max height ${maxH} · Max tilt ${maxTilt.toFixed(1)}° · 0s</p><p class="end-line" style="font-size:18px;opacity:0.9;">Seed ${seed} · ${DIFFICULTIES[currentDifficulty].name}</p>${breakdownHTML()}<p>Press R to restart.</p>`);
    }, 0);
  }
}

let last = performance.now();
let capsizeStart = 0;
let capsizeTimer = 0;
let t = 0;
let frame = 0;
let shedTimer = 0;
let lastElapsed = 0;
let wasDiving = false;
let diveBannerTimer = 0;
let lastSong = 0;
let shakeAmount = 0;
let balancedTime = 0;
let massTimer = 0;
let portMass = 0;
let starMass = 0;
let lanternLit = false;
let listHeld = false;
let diveOver18 = false;
let diveStarted = false;
let warnLatched = false;
let lastBubbleMood = '';

function winGame() {
  const timeBonus = Math.max(100, 2000 - Math.floor(lastElapsed * 5));
  score += timeBonus;
  runStats.time += timeBonus;
  showPopup('+' + timeBonus);
  if (score > best) { best = Math.floor(score); localStorage.setItem('keel_best_' + currentDifficulty, String(best)); }
  tutorialStep = 4;
  gameState = STATE.WIN;
  audio.chime();
  earlyLight = (tide.dives < 2);
  if (score > best) { best = Math.floor(score); localStorage.setItem('keel_best_' + currentDifficulty, String(best)); }
  screens.show(`<h1>SPIRE LIT</h1><p class="end-line">Max height ${maxH} · Max tilt ${maxTilt.toFixed(1)}° · ${Math.floor(lastElapsed)}s</p><p class="end-line" style="font-size:18px;opacity:0.9;">Seed ${seed} · ${DIFFICULTIES[currentDifficulty].name}</p>${breakdownHTML()}<p>Press R to restart.</p>`);
  updateScoreUI();
}

function showCapsizePanel(seconds) {
  const stats = document.getElementById('capsize-stats');
  if (stats) {
    stats.innerHTML = `<div class="end-line">Max height ${maxH} · Max tilt ${maxTilt.toFixed(1)}° · ${seconds}s</div><div class="end-line" style="font-size:18px;opacity:0.9;">Seed ${seed} · ${DIFFICULTIES[currentDifficulty].name}</div>${breakdownHTML()}`;
  }
  capsizePanel.style.display = 'flex';
}

function restart() {
  capsizePanel.style.display = 'none';
  vignette.style.opacity = '0';
  location.href = location.pathname + '?seed=' + Math.floor(Math.random() * 1e9) + '&difficulty=' + currentDifficulty;
}

function showPause() {
  screens.show(`<h1>PAUSED</h1><p>Press Escape to resume, R to restart.</p>
    <label style="font:14px sans-serif;">Mouse sensitivity <input id="sens" type="range" min="0.3" max="3" step="0.1" value="${window.KEEL_MOUSE_SENS || 1}" style="vertical-align:middle;"></label>
    <div id="sensval">${(window.KEEL_MOUSE_SENS || 1).toFixed(1)}</div>
    <br/><button id="resbtn">Resume</button> <button id="rstbtn">Restart</button>`);
  const sl = document.getElementById('sens');
  const sv = document.getElementById('sensval');
  if (sl) sl.addEventListener('input', () => { window.KEEL_MOUSE_SENS = +sl.value; if (sv) sv.textContent = (+sl.value).toFixed(1); });
  const rb = document.getElementById('resbtn');
  if (rb) rb.addEventListener('click', () => { if (gameState === STATE.PAUSED) { gameState = STATE.PLAYING; screens.hide(); } });
  const rs = document.getElementById('rstbtn');
  if (rs) rs.addEventListener('click', () => restart());
}

// unlock and start the ocean bed on the first gesture
function unlockAudio() {
  audio.resume();
  audio.ambience();
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
}
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

window.addEventListener('keydown', e => {
  if (e.code === 'KeyM') {
    const m = audio.toggleMute();
    banner.textContent = m ? 'MUTED' : 'SOUND ON';
    banner.style.display = 'block';
    diveBannerTimer = 1.2;
  }
  if (gameState === STATE.TITLE) {
    let changed = false;
    const diffOrder = ['calm', 'open', 'storm'];
    if (e.code === 'Digit1') { selectedDifficulty = 'calm'; changed = true; }
    if (e.code === 'Digit2') { selectedDifficulty = 'open'; changed = true; }
    if (e.code === 'Digit3') { selectedDifficulty = 'storm'; changed = true; }
    if (e.code === 'ArrowLeft') { const i = diffOrder.indexOf(selectedDifficulty); selectedDifficulty = diffOrder[(i - 1 + 3) % 3]; changed = true; }
    if (e.code === 'ArrowRight') { const i = diffOrder.indexOf(selectedDifficulty); selectedDifficulty = diffOrder[(i + 1) % 3]; changed = true; }
    if (e.code === 'KeyD') { selectedSeedType = 'daily'; selectedSeed = dailySeed; changed = true; }
    if (e.code === 'KeyR') { selectedSeedType = 'random'; selectedSeed = randomSeed; changed = true; }
    if (changed) { renderTitle(); return; }
    if (e.code === 'Enter' || e.code === 'Space') { startGame(); return; }
  }
  if (e.code === 'Escape') {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      showPause();
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      screens.hide();
    }
  }
  if (e.code === 'KeyR' && (gameState === STATE.GAMEOVER || gameState === STATE.WIN || gameState === STATE.PAUSED)) {
    restart();
  }
  const dbg = new URLSearchParams(location.search).get('debug') === '1';
  if (dbg) {
    if (e.code === 'KeyK') { tide.forceDive(); }
    if (e.code === 'KeyL') { player.addInventory(6, 10); }
    if (e.code === 'KeyT') { forceTilt(20); }
  }
});
window.__resume = () => { if (gameState === STATE.PAUSED) { gameState = STATE.PLAYING; screens.hide(); } };
window.__restart = () => restart();

window.addEventListener('click', (e) => {
  if (gameState !== STATE.TITLE) return;
  if (e.target && e.target.closest && (e.target.closest('[data-diff]') || e.target.closest('[data-enter]'))) return;
  startGame();
});

// WEIGHT VIEW: hold TAB
window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    if (gameState === STATE.PLAYING) {
      const tv = getTilt();
      const c = computeCenterOfMass(world);
      weightView.set(true, mesher, { tiltX: tv.tiltX, tiltZ: tv.tiltZ, comX: c.x, comZ: c.z });
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); weightView.set(false, mesher); }
});

// Running total maintained by block edits, so the HUD costs O(1) per frame.
function maxHeight() {
  return world.maxHeight || 0;
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;

  for (let i = 0; i < seaVerts.count; i++) {
    const x = seaVerts.getX(i);
    const y = seaVerts.getY(i);
    const w = Math.sin(x * 0.08 + t * 1.1) * 0.35 + Math.sin(y * 0.09 + t * 0.85) * 0.25 + Math.sin((x + y) * 0.05 + t * 0.6) * 0.15;
    seaVerts.setZ(i, w + (tide.diving ? Math.sin(t * 4) * 0.4 : 0));
  }
  seaVerts.needsUpdate = true;
  if (frame % 4 === 0) seaGeo.computeVertexNormals();
  foam.position.y = tide.seaLevel + 0.05;
  frame++;

  // creature animation
  const nod = Math.sin(t * 0.4) * 0.15;
  head.rotation.y = nod; snout.rotation.y = nod; brow.rotation.y = nod;
  socket.rotation.y = nod; eye.rotation.y = Math.PI / 2 + nod; pupil.rotation.y = nod;
  jaw.rotation.y = nod; jawLine.rotation.y = nod; nostrilL.rotation.y = nod; nostrilR.rotation.y = nod;
  const swish = Math.sin(t * 0.5 + 1) * 0.2;
  tail.rotation.y = swish; tail2.rotation.y = swish; fin.rotation.y = swish;
  // blinking eye
  const blink = Math.sin(t * 0.7) > 0.95;
  eye.scale.y = blink ? 0.2 : 1;
  // creature dives with the tide
    const headLift = (world.seaLevel > -1.5) ? world.seaLevel - 5 : 0;
  head.position.y = 8 + headLift; brow.position.y = 11.2 + headLift; snout.position.y = 6 + headLift;
  jaw.position.y = 4 + headLift; jawLine.position.y = 3.7 + headLift; socket.position.y = 9.4 + headLift; eye.position.y = 9.4 + headLift;
  pupil.position.y = 9.4 + headLift; eyeLight.position.y = 9.4 + headLift;
  nostrilL.position.y = 7 + headLift; nostrilR.position.y = 7 + headLift;
  tail.position.y = 4.5 + headLift * 0.6; tail2.position.y = 6 + headLift * 0.6; fin.position.y = 7 + headLift * 0.6;

  if (gameState === STATE.PLAYING) {
    const td = tide.update(dt);
    lastElapsed = td.elapsed;
    if (td.horn) { audio.horn(); }
    if (td.diving && !wasDiving) {
      // dive start: the giant rolls under, the sea climbs, salvage washes up
      spawnSalvageCrates(3 + Math.floor(Math.random() * 3));
      audio.horn();
      const nextLeg = Math.min(LEGS.length - 1, buildOrders.leg + 1);
      buildOrders.setLeg(nextLeg);
      hud.banner.show('THE KEEL DIVES', `LEG ${nextLeg + 1} \u00b7 ${legName(nextLeg)}`, 4, '#4FD1C5');
      shakeAmount = 0.6;
      if (!shotParam) {
        waveRing.scale.set(24, 24, 24);
        waveMat.opacity = 1.0;
        waveRing.position.set(0, td.seaLevel, 0);
      }
      diveOver18 = false;
    }
    wasDiving = td.diving;
    if (!td.diving && td.warning) {
      if (!warnLatched) {
        warnLatched = true;
        hud.banner.show('HOLD ON', 'THE GIANT IS ABOUT TO DIVE', 3, '#FFB347');
      }
    } else if (!td.warning) {
      warnLatched = false;
    }

    const prevFloor = lastSeaFloor;
    world.seaLevel = td.seaLevel;
    sea.position.y = td.seaLevel + Math.sin(t * 0.5) * 0.1;
    lastSeaFloor = Math.floor(world.seaLevel);
    if (lastSeaFloor !== prevFloor) mesher.requestRebuildAll();

    const pLocal = player.position.clone();
    const { tiltDeg } = updateTilt(world, islandRoot, dt, { playerLocal: pLocal, driftX: td.driftX, driftZ: td.driftZ });
    if (shotParam) window.__tiltDeg = tiltDeg;
    if (tiltDeg > maxTilt) maxTilt = tiltDeg;
    if (tutorialStep === 2 && tiltDeg > 5) tutorialStep = 3;

    if (tiltDeg > 15 && Math.random() < 0.02) audio.creak();
    if (tiltDeg > 18) {
      shedTimer += dt;
      if (shedTimer >= 2) { shedTimer = 0; shedLooseBlock(world, mesher, audio); }
    } else {
      shedTimer = 0;
    }

    if (tiltDeg > 18) {
      camera.rotation.z = Math.sin(t * 4) * 0.03 * ((tiltDeg - 18) / 7);
    } else {
      camera.rotation.z = 0;
    }

    if (gameState === STATE.PLAYING && checkCapsize(tiltDeg, dt)) {
      gameState = 'capsizing';
      capsizeStart = lastElapsed;
      capsizeTimer = 0;
      shakeAmount = 1.4;
      audio.roar();
      vignette.style.opacity = '0.85';
      const timeBonus = Math.floor(lastElapsed) * 3;
      score += timeBonus;
      runStats.time += timeBonus;
      updateScoreUI();
    }

    // a red keel that comes back down while float-moss is aboard counts as saved
    if (tiltDeg >= 25) inRedTilt = true;
    else if (inRedTilt && tiltDeg < 12) {
      if (floatMossCount() > 0) savedByMoss = true;
      inRedTilt = false;
    }

    // red vignette once the keel is past the yellow zone
    vignette.style.opacity = String(Math.max(0, Math.min(0.9, (tiltDeg - 18) / 15)));

    // the creature sings now and then
    if (gameState === STATE.PLAYING && t - lastSong > 26) { lastSong = t; audio.song(); }

    if (shotParam === '1' || shotParam === '2') { best = 1131; }

    // ---- giant mood, balance multiplier, build orders, HUD ----
    const moodRes = creatureMood.update(dt, { tiltDeg, diving: td.diving });
    if (moodRes.jolt) {
      let lost = 0;
      for (let i = 0; i < 3; i++) if (shedLooseBlock(world, mesher, audio)) lost++;
      hud.banner.show('LISTING! +4.2\u00b0', `${lost || 3} BLOCKS LOST`, 2.6, '#FF5A5F');
      balancedTime = 0;
      shakeAmount = Math.max(shakeAmount, 0.5);
      audio.creak();
    }
    if (tiltDeg < 10) balancedTime += dt; else balancedTime = 0;
    const multiplier = Math.max(1, Math.min(5, 1 + Math.floor(balancedTime / 20)));

    if (td.diving) {
      diveStarted = true;
      if (tiltDeg > 18) diveOver18 = true;
    } else if (diveStarted && !diveOver18) {
      listHeld = true;
    }

    const mossOnBoard = floatMossCount();
    const ordersGain = buildOrders.tick({
      maxHeight: maxHeight(), crates: cratesOpened, moss: mossOnBoard,
      lanternLit, listHeld,
    });
    if (ordersGain) {
      score += ordersGain;
      hud.banner.show('ORDER DONE \u2605', `+${ordersGain} \u00b7 ${buildOrders.starsEarned()} STAR${buildOrders.starsEarned() === 1 ? '' : 'S'}`, 3, '#5BE39B');
      audio.chime();
    }

    massTimer += dt;
    if (massTimer >= 0.5) {
      massTimer = 0;
      let p = 0, s = 0;
      for (const [k, t] of world.blocks) {
        if (!isSolid(t)) continue;
        const x = +k.split(',')[0];
        const w = weightOf(t);
        if (x < 0) p += w; else s += w;
      }
      portMass = p; starMass = s;
    }
    const comNow = computeCenterOfMass(world);
    const tiltNow = getTilt();
    const hudBase = {
      leg: buildOrders.leg, orders: buildOrders.orders, stars: buildOrders.starsEarned(),
      tiltDeg, mood: moodRes.mood, jolt: moodRes.jolt,
      diveCountdown: Math.max(0, td.nextDiveTime - td.elapsed), nextDiveInterval: td.nextDiveInterval,
      score, best, multiplier,
      port: portMass, starboard: starMass,
      comX: comNow.x, comZ: comNow.z, tiltX: tiltNow.tiltX, tiltZ: tiltNow.tiltZ,
      hint: 'WEIGHT LEANS THE GIANT \u2014 KEEP THE DOT INSIDE THE RING \u00b7 TAB WEIGHT VIEW',
    };
    if (shotHud) {
      Object.assign(hudBase, shotHud);
      hudBase.tiltDeg = shotHud.tiltDeg;
    }
    hud.update(hudBase);
    if (weightView.on) weightView.sync(mesher, { tiltX: tiltNow.tiltX, tiltZ: tiltNow.tiltZ, comX: comNow.x, comZ: comNow.z });

    if (moodRes.mood !== lastBubbleMood) {
      lastBubbleMood = moodRes.mood;
      const bub = { DOZING: '\u2026zzz', STIRRING: 'MMM?', RESTLESS: 'HRRMMM\u2026', BUCKING: 'RRROOAR!', DIVING: '' }[moodRes.mood];
      if (bub && !shotHud) worldLabels.setBubble(bub, { x: 26, y: 13, z: 0 }, moodRes.mood === 'BUCKING' ? 'rgba(255,90,95,0.94)' : 'rgba(79,209,197,0.92)');
      else if (!bub && !shotHud) worldLabels.hideBubble();
    }
    worldLabels.setCrates(shotParam === '2' ? [] : crateGlows.map((g) => ({ key: g.key, x: g.mesh.position.x, y: g.mesh.position.y + 0.6, z: g.mesh.position.z, text: 'SALVAGE \u00b7 BRASS \u00d72' })));
    worldLabels.update();

    scoreTimer += dt;
    if (scoreTimer >= 1) {
      scoreTimer -= 1;
      const h = maxHeight();
      if (h > maxH) maxH = h;
      const above = Math.max(0, h - initialHeight);
      const heightAdd = above * 5;
      const balanceAdd = (tiltDeg < 10 && h > initialHeight) ? 10 : 0;
      const add = heightAdd + balanceAdd;
      if (add > 0) {
        score += add;
        runStats.height += heightAdd;
        runStats.balance += balanceAdd;
        showPopup('+' + add);
      }
      updateScoreUI();
    }

    updateCreatureBoxes();
    islandRoot.updateMatrixWorld(true);
    player.update(dt);
    player.setClickHintEnabled(gameState === STATE.PLAYING);
    for (const g of crateGlows) {
      g.mesh.position.y = g.mesh.userData.baseY + Math.sin(t * 2 + g.mesh.userData.ph) * 0.16;
      g.mesh.rotation.y += dt * 1.5;
      g.mesh.rotation.x += dt * 0.8;
    }

    // the old hint bar is replaced by the kit hint pill
    hintBar.style.display = 'none';

    // capsizing animation
    if (gameState === 'capsizing') {
      capsizeTimer += dt;
      islandRoot.rotation.x += dt * 1.3;
      if (Math.random() < 0.35) shedLooseBlock(world, mesher, audio);
      shakeAmount = Math.max(shakeAmount, 0.9);
      if (capsizeTimer >= 2.0) {
        gameState = STATE.GAMEOVER;
        if (score > best) { best = Math.floor(score); localStorage.setItem('keel_best_' + currentDifficulty, String(best)); updateScoreUI(); }
        showCapsizePanel(Math.floor(capsizeStart));
      }
    }
    if (shotParam === '1') {
      camera.position.set(30, 28, 40);
      camera.lookAt(-2, 8, 0);
    } else if (shotParam === '2') {
      camera.position.set(30, 30, 42);
      camera.lookAt(-2, 6, 0);
    } else if (shotParam === '3') {
      camera.position.set(46, 18, 34);
      camera.lookAt(0, 6, 0);
    }
  }

  // wave ring animation
  if (waveMat.opacity > 0) {
    waveRing.scale.x += dt * 12;
    waveRing.scale.z += dt * 12;
    waveMat.opacity = Math.max(0, waveMat.opacity - dt * 0.08);
    waveRing.position.y = tide.seaLevel + 0.2;
  }

  // camera shake
  if (shakeAmount > 0) {
    camera.position.x += (Math.random() - 0.5) * shakeAmount;
    camera.position.y += (Math.random() - 0.5) * shakeAmount;
    shakeAmount = Math.max(0, shakeAmount - dt * 0.4);
  }

  // rebuild queue
  mesher.processRebuilds(2);

  // golden beam
  const targetH = tide.seaLevel + 24;
  beam.position.set(0, tide.seaLevel + 20, 0);
  beamCore.position.set(0, tide.seaLevel + 20, 0);
  beamLight.position.set(0, tide.seaLevel + 2, 0);
  ring.position.set(0, targetH, 0);

  if (gameState === STATE.TITLE) {
    const r = shotParam === '4' ? 44 : 62;
    camera.position.set(Math.cos(t * 0.22) * r, shotParam === '4' ? 20 : 28, Math.sin(t * 0.22) * r);
    camera.lookAt(shotParam === '4' ? -16 : 0, shotParam === '4' ? 12 : 6, 0);
  }

  renderer.render(scene, camera);

  if (shotParam && !window.__shotReady && !window.__shotTimer) {
    const delay = shotParam === '2' ? 5000 : 1000;
    window.__shotTimer = setTimeout(() => { window.__shotReady = true; }, delay);
  }
  requestAnimationFrame(loop);
}

const __dbg = new URLSearchParams(location.search).get('debug') === '1';
if (__dbg || shotParam) {
  window.world = world;
  window.player = player;
  window.mesher = mesher;
  window.tide = tide;
  window.islandRoot = islandRoot;
  window.beam = beam;
  window.scene = scene;
  window.camera = camera;
  window.creature = creature;
}
if (__dbg) {
  window.__spawnCrates = (n) => spawnSalvageCrates(n);
  window.breakBlockAt = (x, y, z) => player.breakBlockAt(x, y, z);
  window.placeBlockAt = (x, y, z, s) => player.placeBlockAt(x, y, z, s);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});