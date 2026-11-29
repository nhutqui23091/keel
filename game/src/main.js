// KEEL entry point: lit 3D scene, generated island (chunked), ocean, sky, controls, loop.
import * as THREE from '../vendor/three.module.min.js';
import { generateIsland } from './world-gen.js';
import { createChunkMesher } from './chunk-mesher.js';
import { createPlayerControls } from './player-controls.js';
import { updateTilt, checkCapsize, shedLooseBlock, resetKeel, forceTilt } from './keel-balance.js';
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
world.seaLevel = -2;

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

const tutorialEl = document.createElement('div');
tutorialEl.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);color:#fff;font:14px sans-serif;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.45);padding:8px 14px;border-radius:8px;z-index:7;pointer-events:none;display:none;';
document.body.appendChild(tutorialEl);
function updateTutorial() {
  if (gameState !== STATE.PLAYING) { tutorialEl.style.display = 'none'; return; }
  if (tutorialStep >= 4) { tutorialEl.style.display = 'none'; return; }
  tutorialEl.style.display = 'block';
  tutorialEl.textContent = tutorialHints[tutorialStep];
}

// score UI
const scoreEl = document.createElement('div');
scoreEl.style.cssText = 'position:fixed;top:12px;right:12px;color:#fff;font:18px/1.2 monospace;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.35);padding:6px 10px;border-radius:6px;z-index:6;min-width:120px;text-align:right;';
document.body.appendChild(scoreEl);
const bestEl = document.createElement('div');
bestEl.style.cssText = 'position:fixed;top:46px;right:12px;color:#ffd27f;font:12px monospace;text-shadow:0 1px 2px #000;z-index:6;';
document.body.appendChild(bestEl);

// banner
const banner = document.createElement('div');
banner.style.cssText = 'position:fixed;top:18%;left:50%;transform:translateX(-50%);color:#fff;font:28px/1.2 sans-serif;text-shadow:0 2px 4px #000;z-index:8;pointer-events:none;display:none;';
document.body.appendChild(banner);

// golden beam goal
const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 24, 16, 1, true);
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
const beam = new THREE.Mesh(beamGeo, beamMat);
scene.add(beam);
const ringGeo = new THREE.TorusGeometry(6, 0.35, 12, 48);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.6 });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = Math.PI / 2;
scene.add(ring);

const STATE = { TITLE: 'title', PLAYING: 'playing', PAUSED: 'paused', GAMEOVER: 'gameover', WIN: 'win' };
let gameState = STATE.TITLE;

let score = 0;
let best = +localStorage.getItem('keel_best') || 0;
let scoreTimer = 0;
let lastSeaFloor = Math.floor(world.seaLevel);
const initialHeight = (function () { let m = 0; for (const k of world.blocks.keys()) { const y = +k.split(',')[1]; if (y + 1 > m) m = y + 1; } return m; })();
let maxTilt = 0;
let maxH = initialHeight;
let tutorialStep = 0;
const tutorialHints = ['Hint: hold LMB to mine a block', 'Hint: RMB to place a block', 'Hint: watch the keel gauge', 'Hint: reach the golden beam'];

function updateScoreUI() {
  scoreEl.textContent = `Score: ${Math.floor(score)}`;
  bestEl.textContent = `Best: ${best}`;
}
updateScoreUI();

function showPopup(text) {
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

const player = createPlayerControls({
  camera, canvas, world, islandRoot, mesher,
  getSeaLevel: () => tide.seaLevel,
  getTargetHeight: () => tide.seaLevel + 24,
  onWin: () => { if (gameState === STATE.PLAYING) winGame(); },
  onMine: (type) => { score += 2; showPopup('+2'); updateScoreUI(); if (tutorialStep === 0) tutorialStep = 1; },
  onPlace: (type) => { score += 1; showPopup('+1'); updateScoreUI(); if (tutorialStep === 1) tutorialStep = 2; },
});
// spawn near edge facing center (golden beam visible)
const spawnEdge = world.radius - 6;
const spawnH = (world.heights && world.heights.get(`${spawnEdge},0`)) || 10;
player.spawnAt(spawnEdge, spawnH + 2, 0, Math.PI / 2);

screens.show(`<h1 class='keel-logo'>KEEL</h1><p class='keel-tag'>Build high. Stay balanced. Don't capsize.</p><div class='keel-rules'>⚖ weight → tilt → 💥 capsize</div><p class='keel-controls'>WASD move · Space jump · Shift sprint<br/>LMB mine (hold) · RMB place · 1-8 / wheel hotbar<br/>Esc pause</p><p class='keel-enter'>Press ENTER to start</p><p class='keel-best'>Best: ${best}</p>`);

let last = performance.now();
let t = 0;
let frame = 0;
let shedTimer = 0;
let lastElapsed = 0;

function winGame() {
  const timeBonus = Math.max(100, 2000 - Math.floor(lastElapsed * 5));
  score += timeBonus;
  showPopup('+' + timeBonus);
  if (score > best) { best = Math.floor(score); localStorage.setItem('keel_best', String(best)); }
  tutorialStep = 4;
  gameState = STATE.WIN;
  screens.show(`<h1>SPIRE LIT</h1><p>Max height: ${maxH}<br/>Max tilt: ${maxTilt.toFixed(1)}°<br/>Time: ${Math.floor(lastElapsed)}s<br/>Score: ${Math.floor(score)}<br/>Best: ${best}</p><p>Press R to restart.</p>`);
  updateScoreUI();
}

function restart() {
  location.href = location.pathname + '?seed=' + Math.floor(Math.random() * 1e9);
}

window.addEventListener('keydown', e => {
  if (gameState === STATE.TITLE && (e.code === 'Enter' || e.code === 'Space')) {
    gameState = STATE.PLAYING;
    audio.resume();
    screens.hide();
    return;
  }
  if (e.code === 'Escape') {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      screens.show(`<h1>PAUSED</h1><p>Press Escape to resume, R to restart.</p><button onclick="window.__resume()">Resume</button> <button onclick="window.__restart()">Restart</button>`);
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      screens.hide();
    }
  }
  if (e.code === 'KeyR' && (gameState === STATE.GAMEOVER || gameState === STATE.WIN || gameState === STATE.PAUSED)) {
    restart();
  }
  // debug keys
  const dbg = new URLSearchParams(location.search).get('debug') === '1';
  if (dbg) {
    if (e.code === 'KeyK') { tide.forceDive(); }
    if (e.code === 'KeyL') { player.addInventory(6, 10); }
    if (e.code === 'KeyT') { forceTilt(20); }
  }
});
window.__resume = () => { if (gameState === STATE.PAUSED) { gameState = STATE.PLAYING; screens.hide(); } };
window.__restart = () => restart();

window.addEventListener('click', () => {
  if (gameState === STATE.TITLE) {
    gameState = STATE.PLAYING;
    audio.resume();
    screens.hide();
  }
});

function maxHeight() {
  let m = 0;
  for (const k of world.blocks.keys()) { const y = +k.split(',')[1]; if (y + 1 > m) m = y + 1; }
  return m;
}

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

  if (gameState === STATE.PLAYING) {
    const td = tide.update(dt);
    lastElapsed = td.elapsed;
    if (td.horn) audio.dive();
    if (td.warning) { banner.style.display = 'block'; banner.textContent = `DIVE IN ${Math.ceil(td.bannerCountdown)}`; }
    else banner.style.display = 'none';

    const prevFloor = lastSeaFloor;
    world.seaLevel = td.seaLevel;
    sea.position.y = td.seaLevel + Math.sin(t * 0.5) * 0.1;
    lastSeaFloor = Math.floor(world.seaLevel);
    if (lastSeaFloor !== prevFloor) mesher.buildAll();

    const pLocal = islandRoot.worldToLocal(player.position.clone());
    const { tiltDeg } = updateTilt(world, islandRoot, dt, { playerLocal: pLocal, driftX: td.driftX, driftZ: td.driftZ });
    if (tiltDeg > maxTilt) maxTilt = tiltDeg;
    if (tutorialStep === 2 && tiltDeg > 5) tutorialStep = 3;

    // creak + sway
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

    if (checkCapsize(tiltDeg, dt)) {
      gameState = STATE.GAMEOVER;
      screens.show(`<h1>CAPSIZED</h1><p>Max height: ${maxH}<br/>Max tilt: ${maxTilt.toFixed(1)}°<br/>Time: ${Math.floor(lastElapsed)}s<br/>Score: ${Math.floor(score)}<br/>Best: ${best}</p><p>Press R to restart.</p>`);
    }

    hud.update({ tiltDeg, dives: td.dives, seaLevel: td.seaLevel, height: maxHeight(), targetHeight: td.seaLevel + 24, diveCountdown: td.nextDiveTime - td.elapsed });

    // score
    scoreTimer += dt;
    if (scoreTimer >= 1) {
      scoreTimer -= 1;
      const h = maxHeight();
      if (h > maxH) maxH = h;
      const above = Math.max(0, h - initialHeight);
      let add = above * 5;
      if (tiltDeg < 10 && h > initialHeight) add += 10;
      if (add > 0) { score += add; showPopup('+' + add); }
      updateScoreUI();
    }

    player.update(dt);
    updateTutorial();
  }

  // golden beam position
  const targetH = tide.seaLevel + 24;
  beam.position.set(0, tide.seaLevel + 12, 0);
  ring.position.set(0, targetH, 0);

  if (gameState === STATE.TITLE) {
    const r = 62;
    camera.position.set(Math.cos(t * 0.22) * r, 28, Math.sin(t * 0.22) * r);
    camera.lookAt(0, 6, 0);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
const __dbg = new URLSearchParams(location.search).get('debug') === '1';
if (__dbg) {
  window.world = world;
  window.player = player;
  window.mesher = mesher;
  window.tide = tide;
  window.islandRoot = islandRoot;
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});