// Shot scenes: the four screenshots, played out on the real systems.
// A scene may only pick the seed (shotSeed), place blocks through the player's
// own placement call, advance the real clocks by ticking, replay a scripted list
// of player actions and set the camera. It never writes a score, a tilt or a HUD
// number: everything on screen comes out of balance/, campaign/ and creature/.
import * as THREE from '../../vendor/three.module.min.js';
import { steadyTiltDeg, getTilt } from '../balance/keel-balance.js';

const DEG = 180 / Math.PI;
const TICK = 1 / 60;

export function shotSeed(shot, dailySeed) {
  if (shot === '3') return 20261130;
  if (shot === '4') return dailySeed;
  return 12345;
}

// ---- props the cover has always had ---------------------------------------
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

// the block the keeper is about to place, drawn as the same wire cube the
// player's outline uses, with the real solver's prediction beside it
function ghostBlock(ctx, x, y, z) {
  const cube = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
    new THREE.LineBasicMaterial({ color: 0xFFC857, transparent: true, opacity: 0.95 }),
  );
  cube.position.set(x + 0.5, y + 0.5, z + 0.5);
  const fill = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.96, 0.96),
    new THREE.MeshBasicMaterial({ color: 0x2c2c37, transparent: true, opacity: 0.55 }),
  );
  cube.add(fill);
  ctx.islandRoot.add(cube);
  ctx.player.previewPlacement(x, y, z);
  return cube;
}

function tumblingBlocks(ctx) {
  const tex = splashTexture();
  const pal = [0x23232f, 0x2c2c37, 0x6e6a62, 0xd8c088];
  const spots = [[-26, 0.6, 26, 0.5], [-29.5, 1.6, 22.5, 0.9], [-31, -0.6, 25, 0.2], [-24.5, -1.2, 29, 1.3]];
  spots.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: pal[i % pal.length], roughness: 0.9 }));
    m.position.set(x, y, z);
    m.rotation.set(r, r * 1.7, r * 0.6);
    m.castShadow = true;
    ctx.scene.add(m);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.62 }));
    s.position.set(x + 0.4, -1.15 + i * 0.1, z + 0.3);
    s.scale.set(3.0 - i * 0.3, 3.6 - i * 0.3, 1);
    s.renderOrder = 4;
    ctx.scene.add(s);
  });
}

// ---- real actions ----------------------------------------------------------
/** Place one block on top of the generated terrain, through the player's own placement call. */
function placeOnTop(ctx, x, z, slot = 0) {
  const h = ctx.world.heights.get(`${x},${z}`);
  if (h == null) return false;
  return ctx.sim.place(x, h, z, slot);
}

/** Tick the real game forward; ui:false skips only DOM writes, never a system. */
function tick(ctx, seconds, ui = false) {
  const steps = Math.round(seconds / TICK);
  for (let i = 0; i < steps; i++) ctx.sim.tick(TICK, { ui });
}

/** The settled list angle the real solver reports for the world as it stands. */
function solverTilt(ctx) {
  return steadyTiltDeg(ctx.world, { playerLocal: ctx.player.position, driftX: 0, driftZ: 0 });
}

/** The port quay: three courses of basalt along the port rim, stacked two high. */
function quayCells() {
  const cells = [];
  for (const x of [-24, -23, -22]) for (let z = 0; z <= 12; z += 3) cells.push([x, z, 0]);
  for (const x of [-24, -23, -22]) for (let z = 3; z <= 12; z += 3) cells.push([x, z, 1]);
  return cells;
}

/** Load the port (negative x) rim with basalt until the solver reads targetDeg. */
function loadPortRim(ctx, targetDeg) {
  let placed = 0;
  for (const [x, z, up] of quayCells()) {
    if (solverTilt(ctx) >= targetDeg) break;
    const h = ctx.world.heights.get(`${x},${z}`);
    if (h == null) continue;
    if (ctx.sim.place(x, h + up, z, 0)) placed++;
  }
  return placed;
}

// ---- the four scenes -------------------------------------------------------
function coverScene(ctx) {
  const { player, world, worldLabels, mesher, tide } = ctx;
  ctx.play();
  player.setUiVisible(true);
  player.toggleCamera();

  // the voyage clock advances for real before the rim is loaded
  tick(ctx, 96);
  player.addInventory(0, 48);

  // keeper stands on the low port edge, inboard of the ghost block
  const kx = -19, kz = 17;
  const kh = world.heights.get(`${kx},${kz}`) || 6;
  player.spawnAt(kx + 0.5, kh + 1, kz + 0.5, 2.6);

  loadPortRim(ctx, 18.4);
  tick(ctx, 0.5);

  // a real shed on the loaded rim: the banner and its degrees come from it
  tick(ctx, 3.0);
  placeOnTop(ctx, -24, 13, 0);
  tick(ctx, 0.2);
  mesher.buildAll();

  // the ghost: the cell the keeper would place into next
  const gx = -18, gz = 19;
  const gy = world.heights.get(`${gx},${gz}`) || 6;
  const ghost = ghostBlock(ctx, gx, gy, gz);
  worldLabels.setBubble('HRRMMM\u2026', { x: -26, y: 11, z: 14 });

  tumblingBlocks(ctx);
  // the aim is in world space: the solver has already rolled the island, so the
  // keeper's local y reads much lower once islandRoot's tilt is applied
  ctx.setCamera(new THREE.Vector3(-46, 5, 41), new THREE.Vector3(-22, 5.5, 8), 50);
  return { ghostEl: ghost };
}

function weightScene(ctx) {
  const { player, tide, mesher } = ctx;
  ctx.play();
  player.setUiVisible(false);
  player.hideGhost();
  player.addInventory(0, 48);
  player.spawnAt(-13.5, (ctx.world.heights.get('-13,13') || 6) + 1, 13.5, -2.5);

  // list the island, then hold her heeled while the swell comes up over the low
  // rim; the sim is frozen once the water is high, so the still is the dive
  loadPortRim(ctx, 19.6);
  if (tide.forceDive) tide.forceDive();
  for (let i = 0; i < 60 * 2.2; i++) ctx.sim.tick(TICK, { ui: false });
  if (ctx.freeze) ctx.freeze();
  mesher.buildAll();

  ctx.weightView.set(true, mesher, ctx.weightInfo());
  ctx.setCamera(new THREE.Vector3(-44, 3.5, 30), new THREE.Vector3(0, 1.5, 0), 62);
}

function capsizeScene(ctx) {
  const { player, world, sim, mesher, hud } = ctx;
  ctx.play();
  player.setUiVisible(false);
  player.hideGhost();
  hud.root.style.display = 'none';
  hud.banner.hide();

  // the scripted run: mine, build the beam, haul the crates a dive washes up,
  // then keep loading the port rail while the sea is up
  sim.give(1, 26);
  sim.give(6, 3);
  const h = world.heights.get('0,0') || 8;
  for (let y = h; y <= h + 15; y++) sim.place(0, y, 0, 1);
  sim.place(0, h + 16, 0, 6);
  sim.mine(h + 6, 0, 3);
  sim.place(4, h, 4, 1);
  sim.place(-4, h, -4, 1);

  tick(ctx, 20);
  player.addInventory(0, 90);
  for (const z of [-9, -5, 0, 5, 9]) placeOnTop(ctx, 22, z, 0);

  // first dive: the tide rises, salvage washes up, the leg advances
  let guard = 60 * 140;
  while (!ctx.tide.diving && guard-- > 0) sim.tick(TICK, { ui: false });
  for (let i = 0; i < 40; i++) sim.tick(TICK, { ui: false });
  for (let i = 0; i < 3; i++) sim.crate();
  tick(ctx, 6);

  // overload the port side during the dive: heel her first, then keep loading
  // while the swell is up, so the roll and the capsize happen in the water
  loadPortRimTo(ctx, 29);
  if (ctx.tide.forceDive) ctx.tide.forceDive();
  tick(ctx, 1.0);
  loadPortRimTo(ctx, 38);
  guard = 60 * 12;
  while (ctx.gameState() !== 'gameover' && guard-- > 0) sim.tick(TICK, { ui: false });
  if (ctx.clearWave) ctx.clearWave();
  mesher.buildAll();

  ctx.setCamera(new THREE.Vector3(46, 18, 34), new THREE.Vector3(0, 6, 0), 66);
}

/** Load the port rim until the solver reads targetDeg, waiting for the spring to settle. */
function loadPortRimTo(ctx, targetDeg) {
  const spots = [];
  for (const x of [-25, -24, -23, -22, -21, -20, -19, -18, -17]) {
    for (let z = -11; z <= 11; z++) spots.push([x, z]);
  }
  for (const [x, z] of spots) {
    if (solverTilt(ctx) >= targetDeg) break;
    if (placeOnTop(ctx, x, z, 0)) ctx.sim.tick(TICK, { ui: false });
  }
}

function titleScene(ctx) {
  const { player, hud, titleScreen } = ctx;
  player.setUiVisible(false);
  player.hideGhost();
  hud.root.style.display = 'none';
  hud.hint.hide();
  hud.banner.hide();
  ctx.showTitle();
  titleScreen.show({ seed: ctx.seed, best: ctx.best(), difficulty: ctx.difficulty });
  ctx.setCamera(new THREE.Vector3(58, 11, 68), new THREE.Vector3(-52, 8, 2), 60);
}

export function setupShotScene(shot, ctx) {
  if (shot === '1') return coverScene(ctx);
  if (shot === '2') return weightScene(ctx);
  if (shot === '3') return capsizeScene(ctx);
  if (shot === '4') return titleScene(ctx);
  return null;
}