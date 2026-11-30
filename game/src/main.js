// KEEL entry point. Imports run in the order the dossier is read, systems first:
//   balance/keel-balance.js    torque, tilt, the shed and the capsize check
//   balance/dive-tide.js       the swell clock: dives, sea level, the trough
//   creature/creature-mood.js  the giant's temper: dozing, restless, bucking
//   campaign/voyage-route.js   the eight legs and their names
//   campaign/build-orders.js   the three orders a leg asks of the keeper
//   campaign/shipwright.js     the rig that raises the spire and hauls crates
//   ui/capsize-report.js       the card a finished run is graded on
//   ui/weight-view.js          the torque readout behind tab
// then world/, the leviathan, the player, the rest of the ui, core/ and last
// core/shot-scenes.js, which only ever drives those systems from outside.
import * as THREE from '../vendor/three.module.min.js';
import { updateTilt, checkCapsize, shedLooseBlock, setTiltSensitivity, initWorldTotals, markDirty, computeCenterOfMass, loadSummary, getTilt } from './balance/keel-balance.js';
import { createDiveTide } from './balance/dive-tide.js';
import { createCreatureMood } from './creature/creature-mood.js';
import { LEGS, legName } from './campaign/voyage-route.js';
import { createBuildOrders } from './campaign/build-orders.js';
import { createShipwright } from './campaign/shipwright.js';
import { createCapsizeReport, gradeFor, starsFor } from './ui/capsize-report.js';
import { createWeightView } from './ui/weight-view.js';
import { BLOCK, BLOCKS, isSolid, weightOf } from './world/block-types.js';
import { generateIsland } from './world/world-gen.js';
import { createSea } from './world/sea.js';
import { createSkyAndLight } from './world/sky-and-light.js';
import { createChunkMesher } from './world/chunk-mesher.js';
import { createFx } from './world/fx.js';
import { createGiant } from './creature/giant-body.js';
import { createPlayerControls } from './player/player-controls.js';
import { createAvatar } from './player/player-avatar.js';
import { createHud } from './ui/hud.js';
import { createTitleScreen } from './ui/title-screen.js';
import { createWorldLabels } from './ui/world-labels.js';
import { createAudio } from './core/audio-synth.js';
import { createScreens } from './core/screens.js';
import { setupShotScene, shotSeed } from './core/shot-scenes.js';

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
if (shotParam) loadedSeed = shotSeed(shotParam, dailySeed);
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
if (shotParam) { selectedSeed = loadedSeed; selectedSeedType = 'daily'; }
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

// ---- weight view overlay: the keel-to-COM arrow, its lever label, and the
// tonnage chips on the three heaviest columns. Every number here is read off the
// same totals the solver tilts on; nothing is typed in.
const weightArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 2, 0), 8, 0xff5a5f, 2.6, 1.5);
weightArrow.visible = false;
// drawn over the blocks it measures: the lever lies just above the top surface,
// so without depthTest off the deck would swallow it
for (const m of [weightArrow.line.material, weightArrow.cone.material]) {
  m.depthTest = false;
  m.depthWrite = false;
}
weightArrow.line.renderOrder = 12;
weightArrow.cone.renderOrder = 12;
islandRoot.add(weightArrow);
const weightLabel = document.createElement('div');
weightLabel.style.cssText = 'position:fixed;left:0;top:0;transform:translate(-50%,-50%);display:none;pointer-events:none;z-index:9;font:900 13px/1 var(--font);color:#0b0f14;background:#FFB347;padding:5px 9px;border-radius:5px;letter-spacing:.04em;font-variant-numeric:tabular-nums;';
document.body.appendChild(weightLabel);
const weightChips = [0, 1, 2].map(() => {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:0;top:0;transform:translate(-50%,-50%);display:none;pointer-events:none;z-index:9;font:900 12px/1 var(--font);color:#0b0f14;background:#F2F5F8;padding:5px 8px;border-radius:4px;letter-spacing:.04em;font-variant-numeric:tabular-nums;box-shadow:0 2px 8px rgba(0,0,0,0.45);';
  document.body.appendChild(el);
  return el;
});
let weightInfoCache = null;

function weightInfo() {
  const load = loadSummary(world);
  let tmax = 1;
  const cols = new Map();
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, y, z] = k.split(',').map(Number);
    const w = weightOf(type);
    const t = w * Math.hypot(x + 0.5, z + 0.5);
    if (t > tmax) tmax = t;
    const key = `${x},${z}`;
    const c = cols.get(key);
    if (c) { c.w += w; if (y > c.y) c.y = y; } else cols.set(key, { x, z, y, w });
  }
  const top = [...cols.values()].sort((a, b) => b.w - a.w).slice(0, 3);
  return { tmax, load, top };
}

// a world label may never sit on top of a HUD panel: the chips are placed where
// their column lands, so their position has to be tested against the panels
let panelRects = null;
let panelRectsAt = 0;
function overPanel(px, py) {
  if (!panelRects || performance.now() - panelRectsAt > 800) {
    panelRects = [...document.querySelectorAll('.keel-panel')]
      .filter((n) => n.offsetParent !== null)
      .map((n) => n.getBoundingClientRect());
    panelRectsAt = performance.now();
  }
  return panelRects.some((r) => px > r.left - 8 && px < r.right + 8 && py > r.top - 8 && py < r.bottom + 8);
}

const projVec = new THREE.Vector3();
function placeAtScreen(el, x, y, z) {
  projVec.set(x, y, z);
  islandRoot.localToWorld(projVec);
  projVec.project(camera);
  const onScreen = projVec.z < 1 && Math.abs(projVec.x) < 1.05 && Math.abs(projVec.y) < 1.05;
  const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
  el.style.display = onScreen && !overPanel(sx, sy) ? 'block' : 'none';
  el.style.left = ((projVec.x * 0.5 + 0.5) * window.innerWidth).toFixed(0) + 'px';
  el.style.top = ((-projVec.y * 0.5 + 0.5) * window.innerHeight).toFixed(0) + 'px';
}

function updateWeightOverlay() {
  if (weightView.on && !weightInfoCache) weightInfoCache = weightInfo();
  const on = weightView.on && weightInfoCache;
  weightArrow.visible = !!on;
  weightLabel.style.display = on ? 'block' : 'none';
  if (!on) {
    for (const el of weightChips) el.style.display = 'none';
    return;
  }
  const info = weightInfoCache;
  // the arrow runs from the keel out to the centre of the load added this run,
  // and its length is that lever arm in metres - the same number the card quotes
  const len = Math.max(1, info.load.leverArm);
  const dir = new THREE.Vector3(info.load.loadX, 0, info.load.loadZ);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
  // lay the lever just above the top surface, from the keel to the load
  weightArrow.position.set(0, 1.5, 0);
  weightArrow.setDirection(dir.clone().normalize());
  weightArrow.setLength(len, Math.max(2, len * 0.2), Math.max(1.2, len * 0.1));
  weightLabel.textContent = `LEVER ${len.toFixed(0)} m`;
  placeAtScreen(weightLabel, info.load.loadX, 1.5, info.load.loadZ);
  info.top.forEach((c, i) => {
    weightChips[i].textContent = `${Math.round(c.w).toLocaleString('en-US')} t`;
    placeAtScreen(weightChips[i], c.x + 0.5, c.y + 1.2, c.z + 0.5);
  });
  for (let i = info.top.length; i < 3; i++) weightChips[i].style.display = 'none';
}
const worldLabels = createWorldLabels({ camera, islandRoot });
const creatureMood = createCreatureMood();
const buildOrders = createBuildOrders(0);
window.weightView = weightView;

// the capsize report: a glass card on the left, the rolled island on the right
const capsizeReport = createCapsizeReport({
  onRetry: () => restart(),
  onNewSeed: () => { location.href = location.pathname + '?seed=' + Math.floor(Math.random() * 1e9) + '&difficulty=' + currentDifficulty; },
});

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

// a dive throws one soft foam ring: feathered edges, never brighter than the
// sun glint, and gone within a couple of seconds
function foamRingTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.00, 'rgba(232,246,241,0)');
  g.addColorStop(0.42, 'rgba(232,246,241,0)');
  g.addColorStop(0.62, 'rgba(236,248,244,0.30)');
  g.addColorStop(0.78, 'rgba(240,251,247,0.62)');
  g.addColorStop(0.90, 'rgba(226,242,237,0.24)');
  g.addColorStop(1.00, 'rgba(214,234,229,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const waveMat = new THREE.MeshBasicMaterial({
  map: foamRingTexture(), color: 0xeef7f3, transparent: true, opacity: 0.0,
  depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
});
const waveRing = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), waveMat);
waveRing.rotation.x = -Math.PI / 2;
waveRing.renderOrder = 2;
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
// score is always the sum of these five lines, shown on both end screens
const runStats = { height: 0, balance: 0, build: 0, crates: 0, time: 0 };
let inRedTilt = false;
let savedByMoss = false;
let best = +localStorage.getItem('keel_best_' + currentDifficulty) || 0;
let hasBest = best > 0;
let earlyLight = false;
let scoreTimer = 0;
let lastSeaFloor = Math.floor(world.seaLevel);
const initialHeight = world.maxHeight;
let maxTilt = 0;
let maxH = initialHeight;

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

function recordBest() {
  if (Math.floor(score) > best) {
    best = Math.floor(score);
    hasBest = true;
    localStorage.setItem('keel_best_' + currentDifficulty, String(best));
  }
}

function showPopup(text) {
  // a screenshot must not catch the "+1" / "+CRATE" toasts mid-flight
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
    showPopup('-20 WASHED ASHORE');
    audio.splash();
    const p = islandRoot.localToWorld(player.position.clone());
    waveRing.position.set(p.x, tide.seaLevel + 0.2, p.z);
    waveRing.scale.set(2, 2, 2);
    waveMat.opacity = 0.3;
  },
  onMine: (type, mx, my, mz) => {
    audio.tock();
    score += 2;
    runStats.build += 2;
    showPopup('+2');
    if (type === BLOCK.CRATE) openCrate(mx, my, mz);
  },
  onPlace: (type) => { audio.thunk(); score += 1; runStats.build += 1; showPopup('+1'); if (type === BLOCK.LANTERN) lanternLit = true; },
});

// spawn on island edge, raised, looking across island toward sea
const spawnEdge = world.radius - 4;
const spawnH = (world.heights && world.heights.get(`${spawnEdge},0`)) || 10;
player.spawnAt(spawnEdge, spawnH + 3, 0, Math.PI / 4);

function renderTitle() {
  titleScreen.show({ seed: selectedSeed, best: hasBest ? best : null, difficulty: selectedDifficulty });
  // keep the in-game HUD, hotbar and goal ring out from under the title screen
  hud.root.style.display = 'none';
  player.setUiVisible(false);
  ring.visible = false;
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
  player.setUiVisible(true);
  ring.visible = true;
  gameState = STATE.PLAYING;
  audio.resume();
  audio.ambience();
}

let last = performance.now();
let capsizeStart = 0;
let capsizeTimer = 0;
let t = 0;
let frame = 0;
let shedTimer = 0;
let lastElapsed = 0;
let wasDiving = false;
let shakeAmount = 0;
let balancedTime = 0;
let massTimer = 0;
let lanternLit = false;
let listHeld = false;
let diveStarted = false;
let warnLatched = false;
let lastBubbleMood = '';
let lastSong = 0;

// run history, recorded from the live systems and replayed on the capsize card
const tiltTrace = [];
const diveTrace = [];
let traceClock = 0;
let tipTraceIndex = -1;
let portMass = 0;
let starMass = 0;
let heightAwarded = 0;
let salvageHidden = false;
let peakLoad = null;
let peakLoadDive = false;
let simFrozen = false;
const fmt = (n) => Math.round(n).toLocaleString('en-US');
let diveOver18 = false;

renderTitle();

// ---- shot scenes: staged by core/shot-scenes.js out of real systems only ----
let cameraLock = null;
const shotCtx = {
  world, mesher, islandRoot, scene, camera, player, tide, giant, creatureMood, buildOrders,
  hud, worldLabels, weightView, capsizeReport, screens, titleScreen, avatar, underLight, vignette, sea, sky,
  seed, difficulty: DIFFICULTIES[currentDifficulty].name,
  best: () => (hasBest ? best : null),
  gameState: () => gameState,
  play: () => startGame(),
  showTitle: () => { gameState = STATE.TITLE; renderTitle(); },
  setCamera: (pos, look, fov) => { cameraLock = { pos, look, fov }; },
  weightInfo,
  hideGoalRing: () => { ring.visible = false; ringMat.opacity = 0; },
  hideSalvage: () => { salvageHidden = true; },
  // a dive's foam ring is a one-second effect; a still of the aftermath should
  // not carry the ring it was drawn with
  clearWave: () => { waveMat.opacity = 0; waveRing.visible = false; },
  // freeze the sim for a still, but push one HUD frame first so the panels show
  // the frozen state rather than the zeroes they held before the scene staged it
  freeze: () => {
    stepGameplay(0.008);
    simFrozen = true;
    worldLabels.setCrates([]);
  },
  sim: {
    tick: (dt, opts) => stepGameplay(dt, opts),
    place: (x, y, z, slot) => player.placeBlockAt(x, y, z, slot),
    mine: (x, y, z) => player.breakBlockAt(x, y, z),
    give: (slot, n) => player.addInventory(slot, n),
    com: () => computeCenterOfMass(world),
    crate: () => {
      const g = crateGlows[0];
      if (!g) return false;
      const [x, y, z] = g.key.split(',').map(Number);
      openCrate(x, y, z);
      return true;
    },
  },
};
if (shotParam) setupShotScene(shotParam, shotCtx);

function winGame() {
  const timeBonus = Math.max(100, 2000 - Math.floor(lastElapsed * 5));
  score += timeBonus;
  runStats.time += timeBonus;
  showPopup('+' + timeBonus);
  earlyLight = (tide.dives < 2);
  recordBest();
  gameState = STATE.WIN;
  audio.chime();
  screens.show(`<h1>SPIRE LIT</h1><p class="end-line">Max height ${maxH} · Max tilt ${maxTilt.toFixed(1)}° · ${Math.floor(lastElapsed)}s</p><p class="end-line" style="font-size:18px;opacity:0.9;">Seed ${seed} · ${DIFFICULTIES[currentDifficulty].name}</p>${breakdownHTML()}<p>Press R to restart.</p>`);
}

function showCapsizePanel(seconds) {
  const pk = peakLoad || loadSummary(world);
  const heavySide = pk.side === 'PORT' ? 'Port' : 'Starboard';
  const lightSide = pk.side === 'PORT' ? 'starboard' : 'port';
  const heavyLoad = pk.side === 'PORT' ? pk.port : pk.star;
  const heavyLever = Math.max(1, pk.side === 'PORT' ? pk.portLever : pk.starLever);
  const lever = Math.max(1, pk.leverArm);
  const grade = gradeFor(maxTilt);
  const roll = tiltTrace.slice(-120);
  // markers were recorded against the full trace, so shift them onto the window
  const rollOffset = tiltTrace.length - roll.length;
  capsizeReport.show({
    maxTilt,
    seed,
    difficulty: DIFFICULTIES[currentDifficulty].name.toUpperCase(),
    why: `${heavySide} out-levered ${lightSide} by ${fmt(pk.netLever)} t\u00b7m: ${fmt(heavyLoad)} t of new load ${heavyLever.toFixed(0)} m off the keel, ${(peakLoadDive || diveOver18) ? 'during a dive' : 'on the swell'}.`,
    fix: floatMossCount() > 0
      ? `Float-moss held the low rail: shed the basalt before the next dive and the moss keeps the list under 20\u00b0.`
      : `Shed basalt from the low rim before a dive: ${fmt(weightOf(BLOCK.BASALT))} t out at ${heavyLever.toFixed(0)} m is ${fmt(weightOf(BLOCK.BASALT) * heavyLever)} t\u00b7m against the keel.`,
    roll,
    dives: diveTrace.map(i => i - rollOffset).filter(i => i >= 0 && i < roll.length),
    tipIndex: tipTraceIndex >= 0 ? Math.max(0, Math.min(tipTraceIndex - rollOffset, roll.length - 1)) : -1,
    scores: [
      { label: 'HEIGHT', value: '+' + fmt(runStats.height) },
      { label: 'BALANCE', value: '+' + fmt(runStats.balance) },
      { label: 'BUILD', value: '+' + fmt(runStats.build) },
      { label: 'CRATES', value: '+' + fmt(runStats.crates) },
      { label: 'TIME', value: '+' + fmt(runStats.time) },
      { label: 'TOTAL', value: Math.round(score).toLocaleString('en-US'), total: true },
    ],
    grade,
    stars: starsFor(grade),
    salvage: brassEarned,
    seconds,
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

// The capsize animation: the solver is done, the island keeps rolling on its own.
function runCapsize(dt) {
  capsizeTimer += dt;
  islandRoot.rotation.x += dt * 1.3;
  maxTilt = Math.max(maxTilt, islandRoot.rotation.x * 180 / Math.PI);
  if (Math.random() < 0.35) shedLooseBlock(world, mesher, audio);
  shakeAmount = Math.max(shakeAmount, 0.9);
  underLight.intensity = Math.max(0, underLight.intensity - dt * 1.2);
  if (capsizeTimer >= 2.0) {
    gameState = STATE.GAMEOVER;
    recordBest();
    showCapsizePanel(Math.floor(capsizeStart));
  }
}

// One tick of the real game: the dive clock, the keel solver, the creature's
// mood, the build orders and the score. The render loop and every shot scene
// call this, so a screenshot can only show what this function computed.
function stepGameplay(dt, opts) {
  if (simFrozen) return;
  const ui = !opts || opts.ui !== false;
  if (gameState === 'capsizing') { runCapsize(dt); return; }

  const td = tide.update(dt);
  lastElapsed = td.elapsed;
  if (td.horn) audio.horn();
  if (td.diving && !wasDiving) {
    // dive start: the giant rolls under, the sea climbs, salvage washes up
    spawnSalvageCrates(3 + Math.floor(Math.random() * 3));
    audio.horn();
    const nextLeg = Math.min(LEGS.length - 1, buildOrders.leg + 1);
    buildOrders.setLeg(nextLeg);
    hud.banner.show('THE KEEL DIVES', `LEG ${nextLeg + 1} \u00b7 ${legName(nextLeg)}`, 4, '#4FD1C5');
    shakeAmount = 0.6;
    waveRing.scale.set(15, 15, 15);
    waveMat.opacity = 0.34;
    waveRing.position.set(0, td.seaLevel, 0);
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
  // the chart wants the shape of the whole run, not the last two seconds: sample
  // four times a second and always keep the live frame as the last sample
  traceClock += dt;
  if (traceClock >= 1.0) {
    traceClock = 0;
    tiltTrace.push(tiltDeg);
    if (tiltTrace.length > 320) tiltTrace.shift();
  }
  if (tiltDeg > maxTilt) {
    maxTilt = tiltDeg;
    // snapshot the load at the worst angle, so the card quotes the same numbers
    // the solver was tilting on when the roll peaked
    peakLoad = loadSummary(world);
    peakLoadDive = td.diving;
  }

  if (tiltDeg > 15 && Math.random() < 0.02) audio.creak();
  if (tiltDeg > 18) {
    shedTimer += dt;
    if (shedTimer >= 2) {
      shedTimer = 0;
      if (shedLooseBlock(world, mesher, audio)) {
        tipTraceIndex = Math.max(0, tiltTrace.length - 1);
        hud.banner.show('LISTING!', `${tiltDeg.toFixed(1)}\u00b0 LIST \u00b7 1 BLOCK LOST`, 3.5, '#FF5A5F');
        balancedTime = 0;
      }
    }
  } else {
    shedTimer = 0;
  }

  camera.rotation.z = tiltDeg > 18 ? Math.sin(t * 4) * 0.03 * ((tiltDeg - 18) / 7) : 0;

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
    return;
  }

  // a red keel that comes back down while float-moss is aboard counts as saved
  if (tiltDeg >= 25) inRedTilt = true;
  else if (inRedTilt && tiltDeg < 12) {
    if (floatMossCount() > 0) savedByMoss = true;
    inRedTilt = false;
  }

  vignette.style.opacity = String(Math.max(0, Math.min(0.9, (tiltDeg - 18) / 15)));

  // the creature sings now and then
  if (gameState === STATE.PLAYING && t - lastSong > 26) { lastSong = t; audio.song(); }

  // ---- giant mood, balance multiplier, build orders, HUD ----
  const moodRes = creatureMood.update(dt, { tiltDeg, diving: td.diving });
  if (moodRes.jolt) {
    let lost = 0;
    for (let i = 0; i < 3; i++) if (shedLooseBlock(world, mesher, audio)) lost++;
    if (lost) {
      hud.banner.show('LISTING!', `${tiltDeg.toFixed(1)}\u00b0 LIST \u00b7 ${lost} BLOCKS LOST`, 3.5, '#FF5A5F');
      balancedTime = 0;
      shakeAmount = Math.max(shakeAmount, 0.5);
      audio.creak();
    }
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
    // the load added since launch, the same quantity the solver tilts on -
    // never the island's raw mass, which barely moves when a few blocks go on
    const ls = loadSummary(world);
    portMass = ls.port;
    starMass = ls.star;
  }
  const comNow = computeCenterOfMass(world);
  const tiltNow = getTilt();

  if (ui) {
    hud.update({
      leg: buildOrders.leg, orders: buildOrders.orders, stars: buildOrders.starsEarned(),
      tiltDeg, mood: moodRes.mood, jolt: moodRes.jolt,
      diveCountdown: Math.max(0, td.nextDiveTime - td.elapsed), nextDiveInterval: td.nextDiveInterval,
      score, best: hasBest ? best : null, multiplier,
      port: portMass, starboard: starMass,
      comX: comNow.x, comZ: comNow.z, tiltX: tiltNow.tiltX, tiltZ: tiltNow.tiltZ,
      hint: 'WEIGHT LEANS THE GIANT \u2014 KEEP THE DOT INSIDE THE RING \u00b7 TAB WEIGHT VIEW',
    });
    shipwright.update({ brass: brassWallet, visible: shipwright.open });
    if (weightView.on) weightView.sync(mesher, weightInfoCache || { tmax: 1, load: loadSummary(world) });

    if (moodRes.mood !== lastBubbleMood) {
      lastBubbleMood = moodRes.mood;
      const bub = { DOZING: '\u2026zzz', STIRRING: 'MMM?', RESTLESS: 'HRRMMM\u2026', BUCKING: 'RRROOAR!', DIVING: '' }[moodRes.mood];
      if (bub) worldLabels.setBubble(bub, { x: 26, y: 13, z: 0 }, moodRes.mood === 'BUCKING' ? 'rgba(255,90,95,0.94)' : 'rgba(79,209,197,0.92)');
      else worldLabels.hideBubble();
    }
    // the weight view is a full-island data view: salvage tags would sit on top of it
    worldLabels.setCrates((weightView.on || salvageHidden) ? [] : crateGlows.map((g) => ({ key: g.key, x: g.mesh.position.x, y: g.mesh.position.y + 0.6, z: g.mesh.position.z, text: 'SALVAGE \u00b7 BRASS \u00d72' })));
    worldLabels.update();
  }

  scoreTimer += dt;
  if (scoreTimer >= 1) {
    scoreTimer -= 1;
    const h = maxHeight();
    if (h > maxH) maxH = h;
    const above = Math.max(0, h - initialHeight);
    // pay for each metre of new height once, when it is built; paying the whole
    // height again every second turned +80 m of spire into a +7,205 row
    const heightAdd = Math.max(0, above - heightAwarded) * 5;
    if (above > heightAwarded) heightAwarded = above;
    const balanceAdd = (tiltDeg < 10 && h > initialHeight) ? 1 : 0;
    const add = heightAdd + balanceAdd;
    if (add > 0) {
      score += add;
      runStats.height += heightAdd;
      runStats.balance += balanceAdd;
      if (ui) showPopup('+' + add);
    }
  }

  islandRoot.updateMatrixWorld(true);
  if (ui) {
    player.update(dt);
    avatar.update(dt, { pos: player.position, yaw: player.yaw, mining: player.mining, visible: player.cameraMode === 'third' });
    player.setClickHintEnabled(gameState === STATE.PLAYING);
    for (const g of crateGlows) {
      g.mesh.position.y = g.mesh.userData.baseY + Math.sin(t * 2 + g.mesh.userData.ph) * 0.16;
      g.mesh.rotation.y += dt * 1.5;
      g.mesh.rotation.x += dt * 0.8;
    }
  }
}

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
  giant.update(t, dt, { seaLevel: tide.seaLevel, mood: creatureMood.mood, roll: islandRoot.rotation.x, rollZ: islandRoot.rotation.z });

  if (gameState === STATE.PLAYING || gameState === 'capsizing') stepGameplay(dt);

  // wave ring animation
  if (waveMat.opacity > 0) {
    waveRing.scale.x += dt * 9;
    waveRing.scale.y += dt * 9;
    waveMat.opacity = Math.max(0, waveMat.opacity - dt * 0.18);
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
  hud.banner.update(dt);
  if (weightView.on && massTimer === 0) weightInfoCache = weightInfo();

  if (gameState === STATE.TITLE && !cameraLock) {
    camera.position.set(Math.cos(t * 0.22) * 62, 28, Math.sin(t * 0.22) * 62);
    camera.lookAt(0, 6, 0);
  }
  if (cameraLock) {
    if (cameraLock.fov && camera.fov !== cameraLock.fov) {
      camera.fov = cameraLock.fov;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(cameraLock.pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(cameraLock.look);
    camera.rotation.z = 0;
  }

  updateWeightOverlay();
  renderer.render(scene, camera);

  if (shotParam && !window.__shotReady && !window.__shotTimer) {
    const delay = shotParam === '2' ? 5000 : 1500;
    window.__shotTimer = setTimeout(() => { window.__shotReady = true; }, delay);
  }
  requestAnimationFrame(loop);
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
    hud.banner.show(m ? 'MUTED' : 'SOUND ON', '', 1.2);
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
      weightView.set(true, mesher, weightInfo());
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); weightView.set(false, mesher); }
});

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