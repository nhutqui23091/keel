// KEEL entry point: lit 3D scene, generated island (chunked), ocean, sky, controls, loop.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCK } from './block-types.js';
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
scene.fog = new THREE.FogExp2(0x9a7ab0, 0.014);

// dusk sky gradient
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 2; skyCanvas.height = 512;
const sctx = skyCanvas.getContext('2d');
const grad = sctx.createLinearGradient(0, 0, 0, 512);
grad.addColorStop(0, '#ff7a59');
grad.addColorStop(0.35, '#ff9a6a');
grad.addColorStop(0.6, '#7a5a9a');
grad.addColorStop(1, '#2a2a5a');
sctx.fillStyle = grad; sctx.fillRect(0, 0, 2, 512);
const skyTex = new THREE.CanvasTexture(skyCanvas);
scene.background = skyTex;

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');
const seed = shotParam ? 12345 : (seedParam ? +seedParam : Math.floor(Math.random() * 1e9));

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
const seaMat = new THREE.MeshStandardMaterial({ color: 0x1e8fa8, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88 });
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

const scoreEl = document.createElement('div');
scoreEl.style.cssText = 'position:fixed;top:12px;right:12px;color:#fff;font:18px/1.2 monospace;text-shadow:0 1px 2px #000;background:rgba(0,0,0,0.35);padding:6px 10px;border-radius:6px;z-index:6;min-width:120px;text-align:right;';
document.body.appendChild(scoreEl);
const bestEl = document.createElement('div');
bestEl.style.cssText = 'position:fixed;top:46px;right:12px;color:#ffd27f;font:12px monospace;text-shadow:0 1px 2px #000;z-index:6;';
document.body.appendChild(bestEl);

const banner = document.createElement('div');
banner.style.cssText = 'position:fixed;top:18%;left:50%;transform:translateX(-50%);color:#fff;font:34px/1.2 sans-serif;text-shadow:0 2px 6px #000;z-index:8;pointer-events:none;display:none;text-align:center;';
document.body.appendChild(banner);

// golden beam goal
const beamGeo = new THREE.CylinderGeometry(1.8, 1.8, 80, 20, 1, true);
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
const beamCoreGeo = new THREE.CylinderGeometry(0.7, 0.7, 80, 16, 1, true);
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
const waveGeo = new THREE.TorusGeometry(1, 0.25, 8, 48);
const waveMat = new THREE.MeshBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.0 });
const waveRing = new THREE.Mesh(waveGeo, waveMat);
waveRing.rotation.x = Math.PI / 2;
scene.add(waveRing);

// creature: big voxel head with glowing eye at one end, tail at the other
const creature = new THREE.Group();
const headGeo = new THREE.BoxGeometry(12, 10, 12);
const headMat = new THREE.MeshStandardMaterial({ color: 0x3fa07f, roughness: 0.7, emissive: 0x1f5040, emissiveIntensity: 0.7 });
const head = new THREE.Mesh(headGeo, headMat);
head.position.set(28, 8, 0);
creature.add(head);
const eyeGeo = new THREE.BoxGeometry(3.2, 3.2, 1.0);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffee55 });
const eye = new THREE.Mesh(eyeGeo, eyeMat);
eye.position.set(33.5, 8, 0);
creature.add(eye);
const eyeLight = new THREE.PointLight(0xffee55, 3.5, 28);
eyeLight.position.set(33.5, 8, 0);
creature.add(eyeLight);
const tailGeo = new THREE.BoxGeometry(16, 2.4, 2.4);
const tailMat = new THREE.MeshStandardMaterial({ color: 0x2f7055, roughness: 0.8 });
const tail = new THREE.Mesh(tailGeo, tailMat);
tail.position.set(-26, 2, 0);
creature.add(tail);
scene.add(creature);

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

// spawn on island edge, raised, looking across island toward sea
const spawnEdge = world.radius - 4;
const spawnH = (world.heights && world.heights.get(`${spawnEdge},0`)) || 10;
player.spawnAt(spawnEdge, spawnH + 3, 0, Math.PI / 4);

screens.show(`<h1 class='keel-logo'>KEEL</h1><p class='keel-tag'>Build high. Stay balanced. Don't capsize.</p><div class='keel-rules'>⚖ weight → tilt → 💥 capsize</div><p class='keel-controls'>WASD move · Space jump · Shift sprint<br/>LMB mine (hold) · RMB place · 1-8 / wheel hotbar<br/>Esc pause</p><p class='keel-enter'>Press ENTER to start</p><p class='keel-best'>Best: ${best}</p>`);

// screenshot scenes
window.__shotReady = false;
if (shotParam) {
  // fixed seeded scenes
  if (shotParam === '1' || shotParam === '2') {
    const gh = (world.heights && world.heights.get('0,0')) || 8;
    for (let y = gh; y <= gh + 12; y++) {
      world.blocks.set(`0,${y},0`, (y === gh + 12) ? BLOCK.LANTERN : BLOCK.STONE);
    }
    mesher.buildAll();
    forceTilt(15);
  }
  if (shotParam === '1') {
    screens.hide();
    camera.position.set(28, spawnH + 10, 24);
    camera.lookAt(0, spawnH + 4, 0);
    gameState = STATE.PLAYING;
    player.spawnAt(spawnEdge, spawnH + 3, 0, Math.PI / 4);
  }
  if (shotParam === '2') {
    screens.hide();
    forceTilt(15);
    camera.position.set(26, spawnH + 7, 20);
    camera.lookAt(4, spawnH + 2, 0);
    gameState = STATE.PLAYING;
    setTimeout(() => { if (window.tide) window.tide.forceDive(); }, 200);
  }
  if (shotParam === '3') {
    screens.hide();
    forceTilt(35);
    islandRoot.rotation.x = 35 * Math.PI / 180;
    maxTilt = 35;
    maxH = 23;
    score = 40;
    updateScoreUI();
    gameState = STATE.GAMEOVER;
    screens.show(`<h1>CAPSIZED</h1><p>Max height: ${maxH}<br/>Max tilt: ${maxTilt.toFixed(1)}°<br/>Time: 0s<br/>Score: ${Math.floor(score)}<br/>Best: ${best}</p><p>Press R to restart.</p>`);
  }
  if (shotParam === '4') {
    gameState = STATE.TITLE;
  }
}

let last = performance.now();
let t = 0;
let frame = 0;
let shedTimer = 0;
let lastElapsed = 0;
let wasDiving = false;
let diveBannerTimer = 0;
let shakeAmount = 0;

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
    seaVerts.setZ(i, w + (tide.diving ? Math.sin(t * 4) * 0.4 : 0));
  }
  seaVerts.needsUpdate = true;
  if (frame % 4 === 0) seaGeo.computeVertexNormals();
  frame++;

  // creature animation
  head.rotation.y = Math.sin(t * 0.4) * 0.15;
  tail.rotation.y = Math.sin(t * 0.5 + 1) * 0.2;
  // blinking eye
  const blink = Math.sin(t * 0.7) > 0.95;
  eye.scale.y = blink ? 0.2 : 1;
  // creature dives with the tide
  if (world.seaLevel > -1.5) { head.position.y = world.seaLevel + 3; eye.position.y = world.seaLevel + 3; eyeLight.position.y = world.seaLevel + 3; tail.position.y = world.seaLevel - 1; }
  else { head.position.y = 8; eye.position.y = 8; eyeLight.position.y = 8; tail.position.y = 2; }

  if (gameState === STATE.PLAYING) {
    const td = tide.update(dt);
    lastElapsed = td.elapsed;
    if (td.horn) audio.dive();
    if (td.diving && !wasDiving) {
      // dive start
      banner.style.display = 'block';
      banner.textContent = 'THE KEEL DIVES';
      diveBannerTimer = 4;
      shakeAmount = 0.6;
      waveRing.scale.set(1, 1, 1);
      waveMat.opacity = 0.9;
      waveRing.position.set(0, td.seaLevel, 0);
    }
    wasDiving = td.diving;
    if (diveBannerTimer > 0) {
      diveBannerTimer -= dt;
      if (diveBannerTimer <= 0) { banner.style.display = 'none'; }
    } else if (td.warning) {
      banner.style.display = 'block';
      banner.textContent = `DIVE IN ${Math.ceil(td.bannerCountdown)}`;
    } else {
      banner.style.display = 'none';
    }

    const prevFloor = lastSeaFloor;
    world.seaLevel = td.seaLevel;
    sea.position.y = td.seaLevel + Math.sin(t * 0.5) * 0.1;
    lastSeaFloor = Math.floor(world.seaLevel);
    if (lastSeaFloor !== prevFloor) mesher.requestRebuildAll();

    const pLocal = player.position.clone();
    const { tiltDeg } = updateTilt(world, islandRoot, dt, { playerLocal: pLocal, driftX: td.driftX, driftZ: td.driftZ });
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

    if (checkCapsize(tiltDeg, dt)) {
      gameState = STATE.GAMEOVER;
      screens.show(`<h1>CAPSIZED</h1><p>Max height: ${maxH}<br/>Max tilt: ${maxTilt.toFixed(1)}°<br/>Time: ${Math.floor(lastElapsed)}s<br/>Score: ${Math.floor(score)}<br/>Best: ${best}</p><p>Press R to restart.</p>`);
    }

    hud.update({ tiltDeg, dives: td.dives, seaLevel: td.seaLevel, height: maxHeight(), targetHeight: td.seaLevel + 24, diveCountdown: td.nextDiveTime - td.elapsed });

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
    if (!shotParam) updateTutorial();
    if (shotParam === '1') {
      camera.position.set(28, spawnH + 10, 24);
      camera.lookAt(0, spawnH + 4, 0);
    } else if (shotParam === '2') {
      camera.position.set(26, spawnH + 7, 20);
      camera.lookAt(4, spawnH + 2, 0);
    } else if (shotParam === '3') {
      camera.position.set(22, spawnH + 8, 18);
      camera.lookAt(0, spawnH + 2, 0);
    }
  }

  // wave ring animation
  if (waveMat.opacity > 0) {
    waveRing.scale.x += dt * 6;
    waveRing.scale.z += dt * 6;
    waveMat.opacity = Math.max(0, waveMat.opacity - dt * 0.35);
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
  beam.position.set(0, tide.seaLevel + 26, 0);
  beamCore.position.set(0, tide.seaLevel + 26, 0);
  beamLight.position.set(0, tide.seaLevel + 2, 0);
  ring.position.set(0, targetH, 0);

  if (gameState === STATE.TITLE) {
    const r = 62;
    camera.position.set(Math.cos(t * 0.22) * r, 28, Math.sin(t * 0.22) * r);
    camera.lookAt(0, 6, 0);
  }

  renderer.render(scene, camera);

  if (shotParam && !window.__shotReady && !window.__shotTimer) {
    const delay = shotParam === '2' ? 2200 : 1000;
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
}
if (__dbg) {
  window.breakBlockAt = (x, y, z) => player.breakBlockAt(x, y, z);
  window.placeBlockAt = (x, y, z, s) => player.placeBlockAt(x, y, z, s);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});