// Player controls for KEEL: pointer-lock FPS, movement, collision, interaction.
// Position and velocity are kept in island-LOCAL space; world conversion happens
// only for the camera and tilt. This keeps the rocking island from pushing the
// player around.
import * as THREE from '../../vendor/three.module.min.js';
import { BLOCK, BLOCKS, isSolid, hardnessOf, colorsOf } from '../world/block-types.js';
import { markDirty, placementTiltDelta } from '../balance/keel-balance.js';
import { createHotbar } from '../ui/hotbar.js';

const HOTBAR_BLOCKS = [BLOCK.BASALT, BLOCK.STONE, BLOCK.DRIFTWOOD, BLOCK.MOSS, BLOCK.SAND, BLOCK.BRASS, BLOCK.LANTERN, BLOCK.CORAL, BLOCK.FLOAT_MOSS];

const FIXED_DT = 1 / 120;
const PLAYER_W = 0.6;
const PLAYER_H = 1.8;
const HX = PLAYER_W / 2 - 0.001;
const HZ = PLAYER_W / 2 - 0.001;
const HY = PLAYER_H / 2 - 0.001;
const EPS = 0.001;

export function createPlayerControls({ camera, canvas, world, islandRoot, mesher, creatureBoxes = [], getSeaLevel, getTargetHeight, onWin, onMine, onPlace, onWashedAshore, showClickHint = true, worldLabels = null, uiLayer = null }) {
  const keys = new Set();
  let locked = false;
  let yaw = 0, pitch = 0;
  let camMode = 'first';
  const position = new THREE.Vector3(0, 12, 0); // local space
  const velocity = new THREE.Vector3(); // local space
  const prevPosition = position.clone();
  let eyeYOffset = 0;
  let waterTimer = 0;
  function spawnAt(x, y, z, yawVal) {
    position.set(x, y, z);
    prevPosition.copy(position);
    velocity.set(0, 0, 0);
    yaw = yawVal || 0;
    pitch = 0;
    onGround = true;
    accumulator = 0;
    eyeYOffset = 0;
    waterTimer = 0;
  }
  let onGround = true;
  let inWater = false;
  let uiVisible = true;

  const inventory = new Array(HOTBAR_BLOCKS.length).fill(0);
  inventory[0] = 12; inventory[1] = 12; inventory[2] = 12; inventory[3] = 12; inventory[4] = 4; inventory[6] = 3;
  let selectedSlot = 0;
  let mining = false;
  let mineTarget = null;
  let mineProgress = 0;
  let placeHeld = false;
  let placeCooldown = 0;

  // outline mesh (exactly one 1x1x1 block box, aligned to grid)
  const outlineGeo = new THREE.BoxGeometry(1, 1, 1);
  const outlineMat = new THREE.LineBasicMaterial({ color: 0xffffff });
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(outlineGeo), outlineMat);
  outline.visible = false;
  islandRoot.add(outline);

  // crack overlay: dark shards laid on the face being hit, in three growing stages
  const crackMarkMat = new THREE.MeshBasicMaterial({
    color: 0x0a0806, transparent: true, opacity: 0.92, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const crackMarkGeo = new THREE.BoxGeometry(1, 1, 0.004);
  const crackGroups = [0, 1, 2].map((stage) => {
    const g = new THREE.Group();
    let s = 7331 + stage * 977;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const marks = 2 + stage * 3;
    for (let i = 0; i < marks; i++) {
      const m = new THREE.Mesh(crackMarkGeo, crackMarkMat);
      const len = 0.18 + rnd() * 0.3;
      m.scale.set(len, 0.03 + rnd() * 0.025, 1);
      // spread over a 3x3 grid of the face so the cracks read across the whole block
      const gx = (i % 3) - 1;
      const gy = Math.floor(i / 3) - 1;
      m.position.set(
        gx * 0.27 + (rnd() - 0.5) * 0.12,
        gy * 0.27 + (rnd() - 0.5) * 0.12,
        0.0035,
      );
      m.rotation.z = (rnd() - 0.5) * Math.PI;
      g.add(m);
    }
    g.visible = false;
    islandRoot.add(g);
    return g;
  });
  const crackFaceAxis = new THREE.Vector3(0, 0, 1);
  let crackStage = -1;
  let crackAt = '';
  let crackFaceKey = '';
  function showCrack(x, y, z, normal, stage) {
    const at = `${x},${y},${z}`;
    const face = `${normal.x},${normal.y},${normal.z}`;
    if (at !== crackAt || face !== crackFaceKey) {
      crackAt = at;
      crackFaceKey = face;
      const px = x + 0.5 + normal.x * 0.504;
      const py = y + 0.5 + normal.y * 0.504;
      const pz = z + 0.5 + normal.z * 0.504;
      const q = new THREE.Quaternion().setFromUnitVectors(crackFaceAxis, normal);
      for (const g of crackGroups) {
        g.position.set(px, py, pz);
        g.quaternion.copy(q);
      }
    }
    if (stage !== crackStage) {
      crackStage = stage;
      for (let i = 0; i < crackGroups.length; i++) crackGroups[i].visible = (i === stage);
    }
  }
  function hideCrack() {
    if (crackStage === -1) return;
    crackStage = -1;
    for (const g of crackGroups) g.visible = false;
  }

  // small cube burst in the broken block's own colours
  const partGeo = new THREE.BoxGeometry(1, 1, 1);
  const particles = [];
  function spawnBreakParticles(x, y, z, type) {
    const cols = colorsOf(type);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: cols[i % (cols.length || 1)] ?? 0x888888,
        transparent: true, opacity: 1,
      });
      const m = new THREE.Mesh(partGeo, mat);
      const sc = 0.09 + Math.random() * 0.11;
      m.scale.set(sc, sc, sc);
      m.position.set(
        x + 0.5 + (Math.random() - 0.5) * 0.7,
        y + 0.5 + (Math.random() - 0.5) * 0.7,
        z + 0.5 + (Math.random() - 0.5) * 0.7,
      );
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      islandRoot.add(m);
      particles.push({
        m, mat,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0.5 + Math.random() * 0.3,
        age: 0,
      });
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        islandRoot.remove(p.m);
        p.mat.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vy -= 20 * dt;
      p.m.position.x += p.vx * dt;
      p.m.position.y += p.vy * dt;
      p.m.position.z += p.vz * dt;
      p.m.rotation.x += dt * 4;
      p.m.rotation.z += dt * 3;
      p.mat.opacity = Math.max(0, 1 - p.age / p.life);
    }
  }

  const cross = document.createElement('div');
  cross.style.cssText = 'position:fixed;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;border-radius:50%;pointer-events:none;z-index:5;mix-blend-mode:difference;';
  document.body.appendChild(cross);

  // mining progress ring around the crosshair
  const mineRing = document.createElement('div');
  mineRing.style.cssText = 'position:fixed;left:50%;top:50%;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;pointer-events:none;z-index:5;display:none;';
  const RING_MASK = 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))';
  mineRing.style.webkitMask = RING_MASK;
  mineRing.style.mask = RING_MASK;
  document.body.appendChild(mineRing);
  let ringDeg = -1;
  function updateMineRing() {
    if (!mining || mineProgress <= 0 || !mineTarget) {
      if (ringDeg !== -1) { ringDeg = -1; mineRing.style.display = 'none'; }
      return;
    }
    const deg = Math.max(2, Math.round(Math.min(1, mineProgress) * 360));
    if (deg === ringDeg) return;
    ringDeg = deg;
    mineRing.style.display = 'block';
    mineRing.style.background = `conic-gradient(#ffd27f ${deg}deg, rgba(0,0,0,0.45) ${deg}deg)`;
  }

  const ghost = document.createElement('div');
  ghost.style.cssText = 'position:fixed;left:50%;top:50%;margin:-28px 0 0 14px;padding:4px 10px;border-radius:9px;background:rgba(9,14,22,0.86);border:1px solid rgba(255,255,255,0.16);font:700 12px/1 var(--font);pointer-events:none;z-index:7;display:none;';
  document.body.appendChild(ghost);

  const waterHint = document.createElement('div');
  waterHint.textContent = 'SPACE swim up / climb';
  waterHint.style.cssText = 'position:fixed;left:50%;bottom:104px;transform:translateX(-50%);padding:7px 14px;border-radius:9px;background:rgba(9,14,22,0.86);border:1px solid rgba(79,209,197,0.5);color:#4FD1C5;font:700 12px var(--font);letter-spacing:.08em;pointer-events:none;z-index:7;display:none;';
  document.body.appendChild(waterHint);

  const hotbar = createHotbar(uiLayer);
  function updateHotbar() {
    for (let i = 0; i < HOTBAR_BLOCKS.length; i++) {
      const id = HOTBAR_BLOCKS[i];
      const info = BLOCKS[id];
      const n = inventory[i];
      const avail = (id === BLOCK.BRASS || id === BLOCK.FLOAT_MOSS) ? 'in crates'
        : (id === BLOCK.CORAL) ? 'on the shore' : '';
      hotbar.setSlot(i, {
        name: info.name,
        count: n,
        weight: info.weight,
        selected: i === selectedSlot,
        available: (n <= 0) ? (avail || 'x0') : null,
      });
    }
  }
  updateHotbar();
  function setUiVisibleHotbar(v) { hotbar.setVisible(v); }

  // "Click to play": shown whenever the mouse is free, so the first click is never a no-op
  const lockHint = document.createElement('div');
  lockHint.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:8px;background:rgba(8,16,28,0.38);color:#fff;font:24px sans-serif;text-shadow:0 2px 6px #000;z-index:9;cursor:pointer;text-align:center;';
  lockHint.innerHTML = '<div>Click to play</div><div style="font:12px monospace;opacity:0.85;">mouse look - WASD to move</div>';
  document.body.appendChild(lockHint);
  let clickHintEnabled = false;
  function syncLockHint() {
    lockHint.style.display = (clickHintEnabled && showClickHint && !locked) ? 'flex' : 'none';
  }
  function setClickHintEnabled(v) { clickHintEnabled = !!v; syncLockHint(); }
  function requestLock() {
    const req = canvas.requestPointerLock();
    if (req && typeof req.catch === 'function') req.catch(() => {});
  }
  lockHint.addEventListener('click', () => requestLock());
  syncLockHint();

  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.code.startsWith('Digit')) {
      const i = +e.code.slice(5) - 1;
      if (i >= 0 && i < HOTBAR_BLOCKS.length) { selectedSlot = i; updateHotbar(); }
    }
    if (e.code === 'KeyV' && !e.repeat) { camMode = camMode === 'first' ? 'third' : 'first'; camSmooth = null; }
    if (e.code === 'KeyF' && !e.repeat && (locked || clickHintEnabled)) {
      placeHeld = true;
      placeBlock();
      placeCooldown = 0.25;
    }
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'KeyF') placeHeld = false;
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    selectedSlot = (selectedSlot + (e.deltaY > 0 ? 1 : -1) + 8) % 8;
    updateHotbar();
  }, { passive: false });
  canvas.addEventListener('click', () => { if (!locked) requestLock(); });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) { mining = false; placeHeld = false; }
    syncLockHint();
  });
  document.addEventListener('mousemove', e => {
    if (!locked) return;
    const sens = (window.KEEL_MOUSE_SENS != null) ? window.KEEL_MOUSE_SENS : 1;
    yaw -= e.movementX * 0.0022 * sens;
    pitch -= e.movementY * 0.0022 * sens;
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
  });
  canvas.addEventListener('mousedown', e => {
    if (!locked) { requestLock(); return; }
    if (e.button === 0) mining = true;
    if (e.button === 2) {
      placeHeld = true;
      placeBlock();
      placeCooldown = 0.25;
    }
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) { mining = false; mineProgress = 0; mineTarget = null; }
    if (e.button === 2) placeHeld = false;
  });
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
  });

  function isSolidLocal(x, y, z) {
    return isSolid(world.blocks.get(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`));
  }

  const collideCorner = new THREE.Vector3();
  const collideBounds = new THREE.Box3();
  function hitsCreature(pos) {
    if (!creatureBoxes.length) return false;
    collideBounds.makeEmpty();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      collideCorner.set(
        pos.x + sx * (HX - EPS),
        pos.y + sy * (HY - EPS),
        pos.z + sz * (HZ - EPS),
      );
      islandRoot.localToWorld(collideCorner);
      collideBounds.expandByPoint(collideCorner);
    }
    for (const box of creatureBoxes) {
      if (box && !box.isEmpty() && box.intersectsBox(collideBounds)) return true;
    }
    return false;
  }

  function collides(pos) {
    const minX = Math.floor(pos.x - HX + EPS);
    const maxX = Math.floor(pos.x + HX - EPS);
    const minY = Math.floor(pos.y - HY + EPS);
    const maxY = Math.floor(pos.y + HY - EPS);
    const minZ = Math.floor(pos.z - HZ + EPS);
    const maxZ = Math.floor(pos.z + HZ - EPS);
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++)
        for (let z = minZ; z <= maxZ; z++) {
          if (isSolid(world.blocks.get(`${x},${y},${z}`))) return true;
        }
    return hitsCreature(pos);
  }

  // DDA raycast in local space
  function raycast() {
    const origin = camera.position.clone();
    // convert camera world pos to local
    const oL = islandRoot.worldToLocal(origin.clone());
    // camera forward in local
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const dL = dir.clone().applyQuaternion(islandRoot.quaternion.clone().invert()).normalize();

    const maxDist = 6;
    let p = oL.clone();
    let t0 = 0;
    for (let g = 0; g < 40 && t0 < maxDist; g++) {
      if (!isSolid(world.blocks.get(`${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)}`))) break;
      p.addScaledVector(dL, 0.25);
      t0 += 0.25;
    }
    if (t0 >= maxDist) return null;

    const rem = maxDist - t0;
    let x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    const stepX = dL.x > 0 ? 1 : (dL.x < 0 ? -1 : 0);
    const stepY = dL.y > 0 ? 1 : (dL.y < 0 ? -1 : 0);
    const stepZ = dL.z > 0 ? 1 : (dL.z < 0 ? -1 : 0);
    const tDeltaX = dL.x !== 0 ? Math.abs(1 / dL.x) : Infinity;
    const tDeltaY = dL.y !== 0 ? Math.abs(1 / dL.y) : Infinity;
    const tDeltaZ = dL.z !== 0 ? Math.abs(1 / dL.z) : Infinity;
    let tMaxX = stepX !== 0 ? (stepX > 0 ? (x + 1 - p.x) / Math.abs(dL.x) : (p.x - x) / Math.abs(dL.x)) : Infinity;
    let tMaxY = stepY !== 0 ? (stepY > 0 ? (y + 1 - p.y) / Math.abs(dL.y) : (p.y - y) / Math.abs(dL.y)) : Infinity;
    let tMaxZ = stepZ !== 0 ? (stepZ > 0 ? (z + 1 - p.z) / Math.abs(dL.z) : (p.z - z) / Math.abs(dL.z)) : Infinity;

    let dist = 0;
    let normal = new THREE.Vector3(0, 0, -1);
    for (let i = 0; i < 256; i++) {
      if (dist > rem) break;
      const key = `${x},${y},${z}`;
      if (isSolid(world.blocks.get(key))) {
        return { x, y, z, normal: normal.clone(), distance: dist + t0 };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; dist = tMaxX; tMaxX += tDeltaX; normal.set(-stepX, 0, 0);
      } else if (tMaxY < tMaxZ) {
        y += stepY; dist = tMaxY; tMaxY += tDeltaY; normal.set(0, -stepY, 0);
      } else {
        z += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; normal.set(0, 0, -stepZ);
      }
    }
    return null;
  }

  function placeBlock() {
    const hit = raycast();
    if (!hit) return;
    const nx = hit.x + hit.normal.x;
    const ny = hit.y + hit.normal.y;
    const nz = hit.z + hit.normal.z;
    if (isSolid(world.blocks.get(`${nx},${ny},${nz}`))) return;
    const id = HOTBAR_BLOCKS[selectedSlot];
    if (inventory[selectedSlot] <= 0) return;
    // collision check
    const pMin = new THREE.Vector3(position.x - HX, position.y - HY, position.z - HZ);
    const pMax = new THREE.Vector3(position.x + HX, position.y + HY, position.z + HZ);
    const bMin = new THREE.Vector3(nx, ny, nz);
    const bMax = new THREE.Vector3(nx + 1, ny + 1, nz + 1);
    const overlap = !(bMax.x <= pMin.x || bMin.x >= pMax.x ||
      bMax.y <= pMin.y || bMin.y >= pMax.y ||
      bMax.z <= pMin.z || bMin.z >= pMax.z);
    if (overlap) return;
    world.blocks.set(`${nx},${ny},${nz}`, id);
    world.rev = (world.rev || 0) + 1;
    if (mesher && mesher.rebuildAt) mesher.rebuildAt(nx, ny, nz);
    markDirty(world, `${nx},${ny},${nz}`, id, 0);
    inventory[selectedSlot]--;
    updateHotbar();
    if (onPlace) onPlace(id);
    if (id === BLOCK.LANTERN && getTargetHeight && onWin && ny >= getTargetHeight()) onWin();
  }

  function breakBlockAt(x, y, z) {
    if (!isSolid(world.blocks.get(`${x},${y},${z}`))) return false;
    const t = world.blocks.get(`${x},${y},${z}`);
    const __t2 = world.blocks.get(`${x},${y},${z}`);
    world.blocks.delete(`${x},${y},${z}`);
    world.rev = (world.rev || 0) + 1;
    spawnBreakParticles(x, y, z, t);
    if (mesher && mesher.rebuildAt) mesher.rebuildAt(x, y, z);
    markDirty(world, `${x},${y},${z}`, 0, __t2);
    const slot = HOTBAR_BLOCKS.indexOf(t);
    if (slot >= 0) { inventory[slot]++; updateHotbar(); }
    if (onMine) onMine(t, x, y, z);
    return true;
  }

  function placeBlockAt(x, y, z, slotIdx) {
    slotIdx = (slotIdx == null) ? selectedSlot : slotIdx;
    if (isSolid(world.blocks.get(`${x},${y},${z}`))) return false;
    const id = HOTBAR_BLOCKS[slotIdx];
    if (inventory[slotIdx] <= 0) return false;
    const pMin = new THREE.Vector3(position.x - HX, position.y - HY, position.z - HZ);
    const pMax = new THREE.Vector3(position.x + HX, position.y + HY, position.z + HZ);
    const bMin = new THREE.Vector3(x, y, z);
    const bMax = new THREE.Vector3(x + 1, y + 1, z + 1);
    const overlap = !(bMax.x <= pMin.x || bMin.x >= pMax.x ||
      bMax.y <= pMin.y || bMin.y >= pMax.y ||
      bMax.z <= pMin.z || bMin.z >= pMax.z);
    if (overlap) return false;
    world.blocks.set(`${x},${y},${z}`, id);
    world.rev = (world.rev || 0) + 1;
    if (mesher && mesher.rebuildAt) mesher.rebuildAt(x, y, z);
    markDirty(world, `${x},${y},${z}`, id, 0);
    inventory[slotIdx]--;
    updateHotbar();
    if (onPlace) onPlace(id);
    return true;
  }

  function respawn() {
    const edge = (world.radius || 28) - 6;
    const h = (world.heights && world.heights.get(`${edge},0`)) || 10;
    position.set(edge, h + 2, 0);
    prevPosition.copy(position);
    yaw = Math.PI / 2;
    velocity.set(0, 0, 0);
    onGround = true;
    eyeYOffset = 0;
    waterTimer = 0;
    for (let i = 0; i < HOTBAR_BLOCKS.length; i++) inventory[i] = Math.floor(inventory[i] * 0.8);
    updateHotbar();
  }

  function washAshore() {
    let best = null, bestD = Infinity;
    const sea = getSeaLevel();
    if (world.heights) {
      for (const [k, h] of world.heights) {
        if (h < sea + 2) continue;
        const [bx, bz] = k.split(',').map(Number);
        if (!isSolid(world.blocks.get(`${bx},${h - 1},${bz}`))) continue;
        const d = Math.hypot(bx + 0.5 - position.x, bz + 0.5 - position.z);
        if (d < bestD) { bestD = d; best = { bx, bz, h }; }
      }
    }
    if (best) position.set(best.bx + 0.5, best.h + 2, best.bz + 0.5);
    else respawn();
    prevPosition.copy(position);
    velocity.set(0, 0, 0);
    onGround = true;
    inWater = false;
    waterTimer = 0;
    eyeYOffset = 0;
    if (onWashedAshore) onWashedAshore();
  }

  let accumulator = 0;

  const wallProbe = new THREE.Vector3();
  function touchingWall() {
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const dy of [-0.5, 0, 1.4, 2.8]) {
      wallProbe.set(position.x + dx * (HX + 0.2), position.y + dy, position.z + dz * (HZ + 0.2));
      if (collides(wallProbe)) return true;
    }
    return false;
  }

  function step(dt) {
    prevPosition.copy(position);
    const seaLevel = getSeaLevel();
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keys.has('KeyW')) move.add(forward);
    if (keys.has('KeyS')) move.sub(forward);
    if (keys.has('KeyD')) move.add(right);
    if (keys.has('KeyA')) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    if (!inWater && position.y < seaLevel + 0.9) inWater = true;
    // Holding Space against a cliff keeps the swimmer in the water while they
    // climb; on dry land this is false, so the hint and wash timer stay off.
    const wall = inWater && touchingWall();
    const climbing = wall && keys.has('Space') && position.y < seaLevel + 12;
    // Hysteresis keeps a swimmer through the surface unless they are climbing.
    if (inWater && !climbing && position.y > seaLevel + 1.8) inWater = false;

    const sprint = keys.has('ShiftLeft');
    let speed = sprint ? 4.5 * 1.6 : 4.5;
    if (inWater) speed = 2.2;

    const targetX = move.x * speed;
    const targetZ = move.z * speed;
    const accel = onGround ? 12 : 6;
    const decel = onGround ? 14 : 4;
    function approach(cur, tgt, dt) {
      const rate = (Math.abs(tgt) > Math.abs(cur)) ? accel : decel;
      const diff = tgt - cur;
      const stepAmt = rate * dt;
      if (Math.abs(diff) <= stepAmt) return tgt;
      return cur + Math.sign(diff) * stepAmt;
    }
    velocity.x = approach(velocity.x, targetX, dt);
    velocity.z = approach(velocity.z, targetZ, dt);

    if (inWater) {
      if (climbing) {
        velocity.y = 4; // climb the cliff face at ~4 blocks/s
      } else if (keys.has('Space')) {
        if (position.y < seaLevel + 1.6) velocity.y = Math.min(3, velocity.y + 12 * dt);
        else velocity.y *= 0.5;
      } else if (keys.has('ShiftLeft')) {
        velocity.y -= 12 * dt;
      } else {
        // buoyancy band: settle near the surface rather than bobbing out of it
        velocity.y += (seaLevel + 0.55 - position.y) * 2.2 * dt;
        velocity.y *= 0.82;
      }
      velocity.y = Math.max(-3, Math.min(4, velocity.y));
    } else {
      velocity.y -= 24 * dt;
      if (velocity.y < -40) velocity.y = -40;
      if (onGround && keys.has('Space')) {
        velocity.y = 8.5;
        onGround = false;
      }
    }

    // auto step-up helper
    function tryHorizontal(axis, delta) {
      const pos = position.clone();
      pos[axis] += delta;
      if (!collides(pos)) { position[axis] = pos[axis]; return true; }
      // attempt step up one block if on ground
      if (onGround && axis !== 'y') {
        const raised = position.clone();
        raised.y += 1;
        if (!collides(raised)) {
          const raisedMoved = raised.clone();
          raisedMoved[axis] += delta;
          if (!collides(raisedMoved)) {
            position.copy(raisedMoved);
            // Ease the eye up over ~0.12s instead of snapping a whole block.
            eyeYOffset = Math.max(-1.5, eyeYOffset - 1);
            return true;
          }
        }
      }
      return false;
    }

    // X axis
    const dx = velocity.x * dt;
    if (!tryHorizontal('x', dx)) velocity.x = 0;
    // Y axis
    const dy = velocity.y * dt;
    const newY = position.y + dy;
    const testY = position.clone(); testY.y = newY;
    if (collides(testY)) {
      if (velocity.y < 0) onGround = true;
      else onGround = false;
      velocity.y = 0;
    } else {
      position.y = newY;
      onGround = false;
    }
    // Z axis
    const dz = velocity.z * dt;
    if (!tryHorizontal('z', dz)) velocity.z = 0;

    // respawn
    const horiz = Math.hypot(position.x, position.z);
    const radius = world.radius || 28;
    const seaLevelNow = getSeaLevel();
    if (position.y < seaLevelNow - 6 && horiz > radius + 6) respawn();
    if (position.y < -40) respawn();

    if (inWater) {
      waterTimer += dt;
      if (waterTimer >= 8) { washAshore(); return; }
    } else {
      waterTimer = 0;
    }
  }

  // The ghost label is the solver's real prediction for placing `id` at a cell;
  // the shot scenes call the same function through previewPlacement().
  function previewAt(px, py, pz, id) {
    const delta = placementTiltDelta(world, { playerLocal: position, driftX: 0, driftZ: 0 }, { x: px, y: py, z: pz, type: id });
    const text = `${BLOCKS[id].name.toUpperCase()} \u00b7 ${BLOCKS[id].weight} t \u00b7 ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}\u00b0 LIST`;
    const color = delta < 0 ? '#5BE39B' : '#FF5A5F';
    if (worldLabels && worldLabels.setGhost) {
      worldLabels.setGhost(text, color, { x: px + 0.5, y: py + 1.2, z: pz + 0.5 });
      ghost.style.display = 'none';
    } else {
      ghost.style.display = 'block';
      ghost.textContent = text;
      ghost.style.color = color;
    }
    return { delta, text, color };
  }

  // Raycast, outline and ghost preview run once per rendered frame, not per
  // 120 Hz physics step. Mining progress is advanced with the frame delta.
  function updateInteraction(dt) {
    const hit = raycast();
    if (hit) {
      outline.visible = true;
      outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      outline.material.color.setHex(mining ? 0xff4444 : 0xffffff);
      if (mining) {
        const type = world.blocks.get(`${hit.x},${hit.y},${hit.z}`);
        const sl = getSeaLevel ? getSeaLevel() : -2;
        if (hit.y < sl) { mineProgress = 0; mineTarget = null; hideCrack(); }
        else {
          const h = hardnessOf(type) || 1;
          if (mineTarget && (mineTarget.x !== hit.x || mineTarget.y !== hit.y || mineTarget.z !== hit.z)) mineProgress = 0;
          mineTarget = { x: hit.x, y: hit.y, z: hit.z };
          // halved mining time: hardness is the old seconds-per-block, doubled here
          mineProgress += dt * (2 / h);
          showCrack(hit.x, hit.y, hit.z, hit.normal, Math.min(2, Math.floor(mineProgress * 3)));
          if (mineProgress >= 1) {
            breakBlockAt(hit.x, hit.y, hit.z);
            mineProgress = 0;
            mineTarget = null;
            hideCrack();
          }
        }
      } else {
        mineProgress = 0;
        hideCrack();
      }
    } else {
      outline.visible = false;
      mineProgress = 0;
      mineTarget = null;
      hideCrack();
    }

    // held place (RMB or F) repeats four times a second
    if (placeCooldown > 0) placeCooldown = Math.max(0, placeCooldown - dt);
    if (placeHeld && placeCooldown === 0) {
      placeBlock();
      placeCooldown = 0.25;
    }

    // ghost preview of tilt change if placed (skipped while a shot locks the ghost)
    if (!ghostLocked) {
      const id = HOTBAR_BLOCKS[selectedSlot];
      if (inventory[selectedSlot] > 0 && hit && id) {
        previewAt(hit.x + hit.normal.x, hit.y + hit.normal.y, hit.z + hit.normal.z, id);
      } else {
        if (worldLabels && worldLabels.hideGhost) worldLabels.hideGhost();
        ghost.style.display = 'none';
      }
    }
  }

  const cameraLocal = new THREE.Vector3();
  const camRay = new THREE.Raycaster();
  let camSmooth = null;
  function updateCamera(dt, alpha) {
    eyeYOffset += (0 - eyeYOffset) * (1 - Math.exp(-dt / 0.04));
    if (Math.abs(eyeYOffset) < 0.001) eyeYOffset = 0;
    cameraLocal.copy(prevPosition).lerp(position, alpha);
    islandRoot.updateMatrixWorld(true);
    const worldPos = islandRoot.localToWorld(cameraLocal.clone());
    camera.rotation.order = 'YXZ';
    if (camMode === 'third') {
      const pivot = worldPos.clone(); pivot.y += 1.6 + eyeYOffset;
      const look = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      pivot.add(look.clone().multiplyScalar(1.5));
      const back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const goalDir = back.clone().multiplyScalar(5.2).add(new THREE.Vector3(0, 1.5 - pitch * 2.4, 0));
      const len = goalDir.length(); goalDir.normalize();
      camRay.camera = camera;
      camRay.set(pivot, goalDir); camRay.far = len + 0.4;
      const hits = camRay.intersectObject(islandRoot, true);
      let d = len;
      for (const h of hits) { if (h.distance > 0.6) { d = Math.max(1.2, h.distance - 0.4); break; } }
      const goal = pivot.clone().add(goalDir.multiplyScalar(d));
      const sea = getSeaLevel ? getSeaLevel() : -2;
      if (goal.y < sea + 0.9) goal.y = sea + 0.9;
      if (!camSmooth) camSmooth = goal.clone();
      camSmooth.lerp(goal, 1 - Math.exp(-dt / 0.09));
      if (camSmooth.y < sea + 0.9) camSmooth.y = sea + 0.9;
      camera.position.copy(camSmooth);
      camera.up.set(0, 1, 0);
      camera.lookAt(pivot);
      return;
    }
    camSmooth = null;
    camera.position.copy(worldPos);
    camera.position.y += 0.7 + eyeYOffset;
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  function update(dt) {
    dt = Math.min(0.05, dt);
    accumulator += dt;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 8) {
      step(FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (accumulator > 0.1) accumulator = 0;
    if (steps === 0) prevPosition.copy(position);
    const alpha = steps ? Math.min(1, accumulator / FIXED_DT) : 1;
    updateCamera(dt, alpha);
    updateInteraction(dt);
    updateMineRing();
    updateParticles(dt);
    waterHint.style.display = (inWater && uiVisible) ? 'block' : 'none';
  }

  function spawn(x, y, z, yawVal) { spawnAt(x, y, z, yawVal); }
  function addInventory(slot, count) {
    if (slot < 0 || slot >= HOTBAR_BLOCKS.length) return;
    inventory[slot] += count;
    updateHotbar();
  }
  function refreshHotbar() { updateHotbar(); }
  function setUiVisible(v) {
    uiVisible = !!v;
    hotbar.setVisible(v);
    cross.style.display = v ? 'block' : 'none';
    ghost.style.display = 'none';
    mineRing.style.display = 'none';
    if (!v) waterHint.style.display = 'none';
  }
  let ghostLocked = false;
  function hideGhost() { ghostLocked = true; ghost.style.display = 'none'; }
  function showGhost(text, color) {
    ghostLocked = true;
    ghost.style.display = 'block';
    ghost.style.font = '700 26px monospace';
    ghost.style.background = 'rgba(8,16,28,0.72)';
    ghost.style.padding = '4px 12px';
    ghost.style.borderRadius = '8px';
    ghost.style.border = '1px solid ' + (color || '#2ecc71');
    ghost.style.marginLeft = '-14px';
    ghost.style.marginTop = '-38px';
    ghost.textContent = text;
    ghost.style.color = color || '#2ecc71';
  }
  const api = {
    update, position, velocity, inventory,
    selectedSlot: () => selectedSlot,
    get locked() { return locked; },
    get inWater() { return inWater; },
    get waterTimer() { return waterTimer; },
    get yaw() { return yaw; },
    get mining() { return mining; },
    get cameraMode() { return camMode; },
    get moving() { return Math.hypot(velocity.x, velocity.z) > 0.5; },
    toggleCamera() { camMode = camMode === 'first' ? 'third' : 'first'; camSmooth = null; },
    lockHint, setUiVisible, showGhost, hideGhost, setClickHintEnabled,
    addInventory, refreshHotbar, spawnAt, spawn, washAshore,
    breakBlockAt, placeBlockAt,
    // lock the ghost on a chosen cell and show the solver's prediction there
    previewPlacement(x, y, z, slotIdx) {
      ghostLocked = true;
      const id = HOTBAR_BLOCKS[(slotIdx == null) ? selectedSlot : slotIdx];
      return previewAt(x, y, z, id);
    },
  };
  if (typeof window !== 'undefined') window.player = api;
  return api;
}