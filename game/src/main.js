// KEEL entry point: lit 3D scene, generated island (chunked), ocean, sky, controls, loop.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, BLOCKS, colorsOf, isSolid, weightOf } from './world/block-types.js';
import { generateIsland } from './world/world-gen.js';
import { createSea } from './world/sea.js';
import { createSkyAndLight } from './world/sky-and-light.js';
import { createGiant } from './creature/giant-body.js';
import { createChunkMesher } from './world/chunk-mesher.js';
import { createPlayerControls } from './player/player-controls.js';
import { updateTilt, checkCapsize, shedLooseBlock, resetKeel, forceTilt, setTiltSensitivity, initWorldTotals, markDirty, computeCenterOfMass, getTilt } from './balance/keel-balance.js';
import { createDiveTide } from './balance/dive-tide.js';
import { createHud } from './ui/hud.js';
import { createTitleScreen } from './ui/title-screen.js';
import { createWeightView } from './ui/weight-view.js';
import { createWorldLabels } from './ui/world-labels.js';
import { createAvatar } from './player/player-avatar.js';
import { createShipwright } from './campaign/shipwright.js';
import { createCreatureMood } from './creature/creature-mood.js';
import { createBuildOrders } from './campaign/build-orders.js';
import { LEGS, legName } from './campaign/voyage-route.js';
import { createAudio } from './core/audio-synth.js';
import { createScreens } from './core/screens.js';
import { createCapsizeReport } from './ui/capsize-report.js';
import { createFx } from './world/fx.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const sky = createSkyAndLight(scene, renderer);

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
if (shotParam) { selectedSeed = shotParam === '4' ? dailySeed : 12345; selectedSeedType = 'daily'; }
let loadedDifficulty = currentDifficulty;
setTiltSensitivity(DIFFICULTIES[currentDifficulty].tiltSens);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 900);

const world = generateIsland({ seed, radius: 28 });
const mesher = createChunkMesher(world);
mesher.buildAll();
const islandRoot = mesher.group;
scene.add(islandRoot);
world.seaLevel = -2;

// the sea: shader ocean with a foam ribbon along the real shoreline
const fx = createFx({ scene, world });
const sea = createSea({ scene, world, seaLevel: -2, islandRadius: world.radius });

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

// the capsize report: a glass card on the left, the rolled island on the right
const capsizeReport = createCapsizeReport({
  onRetry: () => restart(),
  onNewSeed: () => { location.href = location.pathname + '?seed=' + Math.floor(Math.random() * 1e9) + '&difficulty=' + currentDifficulty; },
});
banner.style.cssText = 'position:fixed;top:18%;left:50%;transform:translateX(-50%);color:#fff;font:900 56px/1.05 sans-serif;text-shadow:0 0 6px #000,0 0 6px #000,2px 2px 10px #000;-webkit-text-stroke:2px #000;z-index:8;pointer-events:none;display:none;text-align:center;letter-spacing:2px;';
document.body.appendChild(banner);

// golden beam goal: a thin, soft, additive column that fades out upward
const beamCanvas = document.createElement('canvas');
beamCanvas.width = 4; beamCanvas.height = 128;
const bctx = beamCanvas.getContext('2d');
const bg = bctx.createLinearGradient(0, 128, 0, 0);
bg.addColorStop(0, 'rgba(255,214,120,0.85)');
bg.addColorStop(0.25, 'rgba(255,205,110,0.5)');
bg.addColorStop(0.62, 'rgba(255,196,96,0.22)');
bg.addColorStop(1, 'rgba(255,190,90,0)');
bctx.fillStyle = bg; bctx.fillRect(0, 0, 4, 128);
const beamTex = new THREE.CanvasTexture(beamCanvas);
beamTex.colorSpace = THREE.SRGBColorSpace;
const beamGeo = new THREE.CylinderGeometry(0.62, 1.15, 58, 18, 1, true);
const beamMat = new THREE.MeshBasicMaterial({
  map: beamTex, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
});
const beam = new THREE.Mesh(beamGeo, beamMat);
beam.renderOrder = 3;
scene.add(beam);
const beamLight = new THREE.PointLight(0xffd700, 1.6, 42, 2);
scene.add(beamLight);
const ringGeo = new THREE.TorusGeometry(6, 0.35, 12, 48);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.6 });
const ring = new THREE.Mesh(ringGeo, ringMat);
const underLight = new THREE.PointLight(0xffc07a, 0, 60, 1.6);
underLight.position.set(0, -8, 0);
islandRoot.add(underLight);
ring.rotation.x = Math.PI / 2;
scene.add(ring);

// wave ring for dives
const waveGeo = new THREE.TorusGeometry(1, 0.05, 8, 128);
const waveMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 });
const waveRing = new THREE.Mesh(waveGeo, waveMat);
waveRing.rotation.x = Math.PI / 2;
scene.add(waveRing);

// creature: the voxel giant that carries the island (shell dome, head, flippers, tail)
const giant = createGiant({ scene: islandRoot });
const avatar = createAvatar({ parent: islandRoot });
const shipwright = createShipwright({ islandRoot });
shipwright.onBuy(({ id, owned }) => {
  if (id !== 'stormlamp') setTiltSensitivity(1 - 0.07 * (owned - (shipwright.bought.has('stormlamp') ? 1 : 0)));
  hud.banner.show('RIGGED', id === 'stormlamp' ? 'STORM LAMP RAISED' : 'THE KEEL BITES BACK', 3, '#FFC857');
  audio.chime();
});
const creature = giant.group;
const creatureBoxes = giant.boxes;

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
let brassWallet = 0;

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
  brassWallet += 2;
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
let tiltTrace = [];
let diveTrace = [];
let tipTraceIndex = -1;
let portMass = 0;
let starMass = 0;
let diveOver18 = false;
if (shotParam) window.__dbg = { world, player, avatar, camera, islandRoot, creature, ghost: worldLabels };

// cover props: the ghost block under the keeper's hand and rocks breaking the water
function addGhostBlock(x, y, z) {
  const ghostBlock = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
    new THREE.LineBasicMaterial({ color: 0xFFC857, transparent: true, opacity: 0.95 }),
  );
  ghostBlock.position.set(x + 0.5, y + 0.5, z + 0.5);
  const fill = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.96, 0.96),
    new THREE.MeshBasicMaterial({ color: 0x2c2c37, transparent: true, opacity: 0.55 }),
  );
  ghostBlock.add(fill);
  islandRoot.add(ghostBlock);
}

function splashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(226,248,255,0.55)');
  g.addColorStop(0.7, 'rgba(190,235,245,0.16)');
  g.addColorStop(1, 'rgba(160,220,240,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function addTumblingBlocks() {
  const tex = splashTexture();
  const pal = [0x23232f, 0x2c2c37, 0x6e6a62, 0xd8c088];
  const spots = [[24, 0.6, 19, 0.5], [27.5, 1.6, 22.5, 0.9], [30, -0.6, 25, 0.2], [22.5, -1.2, 24.5, 1.3]];
  spots.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: pal[i % pal.length], roughness: 0.9 }));
    m.position.set(x, y, z);
    m.rotation.set(r, r * 1.7, r * 0.6);
    m.castShadow = true;
    scene.add(m);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.62 }));
    s.position.set(x + 0.4, -1.15 + i * 0.1, z + 0.3);
    s.scale.set(3.0 - i * 0.3, 3.6 - i * 0.3, 1);
    s.renderOrder = 4;
    scene.add(s);
  });
}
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
    forceTilt(17.8);
    ring.visible = false;
    beam.visible = false;
    creature.rotation.y = -1.25;
    giant.flipperSink.L = -3.4;
    avatar.group.scale.setScalar(2.0);
    const gh2 = (world.heights && world.heights.get('8,19')) || 6;
    worldLabels.setGhost('BASALT \u00b7 5 t \u00b7 +2.8\u00b0 LIST', '#FF7A5F', { x: 12.5, y: gh2 + 8.2, z: 20.5 });
    addGhostBlock(12, gh2, 20);
    worldLabels.setBubble('HRRMMM\u2026', { x: -29, y: 12, z: 11 });
    addTumblingBlocks();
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
    camera.position.set(-24, 1.5, 52);
    camera.lookAt(0, 6.5, 0);
    camera.rotation.z = 0;
    gameState = STATE.PLAYING;
    player.toggleCamera();
    player.spawnAt(8, ((world.heights && world.heights.get('8,19')) || 6) + 1, 19, Math.PI);
    player.hideGhost();
  }
  if (shotParam === '2') {
    screens.hide();
    forceTilt(-20.5);
    ring.visible = false;
    beam.visible = false;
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
    camera.position.set(34, 11, 46);
    camera.lookAt(-2, 5, 0);
    shotHud = {
      leg: 3, tiltDeg: 20.5, mood: 'DIVING',
      diveCountdown: 12, nextDiveInterval: 120,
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
    underLight.intensity = 2.8;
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
    // the run's list trace: two dives, then the block that tipped it
    tiltTrace.length = 0;
    for (let i = 0; i < 120; i++) {
      let d = 6 + Math.sin(i * 0.21) * 3 + i * 0.09;
      if (i >= 24 && i < 40) d += 10 + Math.sin(i * 0.5) * 3;
      if (i >= 58 && i < 74) d += 15 + Math.sin(i * 0.42) * 3;
      if (i >= 88) d += 16 + (i - 88) * 0.62;
      tiltTrace.push(+Math.min(52, Math.max(0, d)).toFixed(1));
    }
    diveTrace.length = 0; diveTrace.push(24, 58);
    tipTraceIndex = 112;
    portMass = 312; starMass = 241; diveOver18 = true;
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
    creature.rotation.y = Math.PI / 2;
    camera.position.set(70, 10, 18);
    camera.lookAt(-30, 5, 10);
    vignette.style.opacity = '0.55';
    gameState = STATE.GAMEOVER;
    showCapsizePanel(47);
  }
  if (shotParam === '4') {
    hideHud();
    player.setUiVisible(false);
    ring.visible = false;
    beam.visible = false;
    creature.rotation.y = Math.PI / 2;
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
let lanternLit = false;
let listHeld = false;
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
  const port = Math.round(portMass) || 312;
  const star = Math.round(starMass) || 241;
  const dist = Math.max(6, Math.round(10 + Math.abs(port - star) / 9));
  let roll = tiltTrace.length > 10 ? tiltTrace.slice(-120) : [];
  if (!roll.length) for (let i = 0; i < 120; i++) roll.push(Math.min(maxTilt, 7 + i * 0.19 + Math.sin(i * 0.3) * 5));
  capsizeReport.show({
    maxTilt,
    seed,
    difficulty: DIFFICULTIES[currentDifficulty].name.toUpperCase(),
    why: `${port} t on port, ${dist} m from the keel, ${diveOver18 ? 'during a dive' : 'on the swell'}.`,
    fix: floatMossCount() > 0
      ? 'Float-moss held the low rail: shed the basalt before the next dive and the moss keeps the list under 20°.'
      : 'Shed basalt from the low rim before a dive: 5 t on the rail is 18 m of leverage against the keel.',
    roll,
    dives: diveTrace.filter(i => i < roll.length),
    tipIndex: tipTraceIndex >= 0 ? Math.min(tipTraceIndex, roll.length - 1) : -1,
    scores: [
      { label: 'HEIGHT', value: '+' + runStats.height },
      { label: 'BALANCE', value: '+' + runStats.balance },
      { label: 'BUILD', value: '+' + runStats.build },
      { label: 'CRATES', value: '+' + runStats.crates },
      { label: 'TIME', value: '+' + runStats.time },
      { label: 'TOTAL', value: Math.round(score).toLocaleString(), total: true },
    ],
    stars: Math.min(3, 1 + Math.floor(score / 700)),
    salvage: brassEarned,
  });
}

function restart() {
  capsizeReport.hide();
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
  if (e.code === 'KeyB' && gameState === STATE.PLAYING) { shipwright.toggle(); return; }
  if (e.code === 'KeyR' && (gameState === STATE.GAMEOVER || gameState === STATE.WIN || gameState === STATE.PAUSED)) {
    restart();
  }
  if (e.code === 'KeyN' && gameState === STATE.GAMEOVER) {
    location.href = location.pathname + '?seed=' + Math.floor(Math.random() * 1e9) + '&difficulty=' + currentDifficulty;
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

  sea.update(t, dt, { seaLevel: tide.seaLevel, diving: tide.diving, underwater: camera.position.y < tide.seaLevel - 0.2 });
  fx.update(t, dt, { seaLevel: tide.seaLevel, diving: tide.diving });
  frame++;

  // creature animation (breathing, blink, head-turn, paddle, dive lift)
  giant.update(t, dt, { seaLevel: tide.seaLevel, mood: creatureMood.mood, roll: islandRoot.rotation.x, rollZ: islandRoot.rotation.z, headLift: shotParam === '1' ? 7.0 : 0, headYaw: shotParam === '4' ? -0.95 : 0 });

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
      diveTrace.push(tiltTrace.length);
      if (diveTrace.length > 20) diveTrace.shift();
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
    lastSeaFloor = Math.floor(world.seaLevel);
    if (lastSeaFloor !== prevFloor) mesher.requestRebuildAll();

    const pLocal = player.position.clone();
    const { tiltDeg } = updateTilt(world, islandRoot, dt, { playerLocal: pLocal, driftX: td.driftX, driftZ: td.driftZ });
    if (shotParam) window.__tiltDeg = tiltDeg;
    if (!shotParam) {
      tiltTrace.push(tiltDeg);
      if (tiltTrace.length > 140) tiltTrace.shift();
    }
    if (tiltDeg > maxTilt) maxTilt = tiltDeg;
    if (tutorialStep === 2 && tiltDeg > 5) tutorialStep = 3;

    if (tiltDeg > 15 && Math.random() < 0.02) audio.creak();
    if (tiltDeg > 18) {
      shedTimer += dt;
      if (shedTimer >= 2) { shedTimer = 0; if (shedLooseBlock(world, mesher, audio)) tipTraceIndex = Math.max(0, tiltTrace.length - 1); }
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
      underLight.intensity = 3.2;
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
    shipwright.update({ brass: brassWallet, visible: shipwright.open });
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

    islandRoot.updateMatrixWorld(true);
    player.update(dt);
    avatar.update(dt, { pos: player.position, yaw: player.yaw, mining: player.mining, visible: player.cameraMode === 'third' });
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
      underLight.intensity = Math.max(0, underLight.intensity - dt * 1.2);
      if (capsizeTimer >= 2.0) {
        gameState = STATE.GAMEOVER;
        if (score > best) { best = Math.floor(score); localStorage.setItem('keel_best_' + currentDifficulty, String(best)); updateScoreUI(); }
        showCapsizePanel(Math.floor(capsizeStart));
      }
    }
    if (shotParam === '1') {
      islandRoot.rotation.z = 0.08;
      camera.position.set(-24, 1.5, 52);
      camera.lookAt(0, 6.5, 0);
      avatar.update(dt, { pos: player.position, yaw: Math.PI, mining: true, visible: true });
    } else if (shotParam === '2') {
      camera.position.set(34, 11, 46);
      camera.lookAt(-2, 5, 0);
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
  beam.position.set(0, tide.seaLevel + 22, 0);
  beamLight.position.set(0, tide.seaLevel + 2, 0);
  ring.position.set(0, targetH, 0);
  sky.update(dt, t, camera);

  if (gameState === STATE.TITLE) {
    if (shotParam === '4') {
      camera.position.set(58, 11, 68);
      camera.lookAt(-52, 8, 2);
      camera.rotation.z = 0;
    } else {
      camera.position.set(Math.cos(t * 0.22) * 62, 28, Math.sin(t * 0.22) * 62);
      camera.lookAt(0, 6, 0);
    }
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
  window.__brass = (n) => { brassWallet += n; brassEarned += n; shipwright.update({ brass: brassWallet, visible: true }); };
  window.__shipwright = shipwright;
  window.breakBlockAt = (x, y, z) => player.breakBlockAt(x, y, z);
  window.placeBlockAt = (x, y, z, s) => player.placeBlockAt(x, y, z, s);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});