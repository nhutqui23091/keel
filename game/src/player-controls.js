// Player controls for KEEL: pointer-lock FPS, movement, collision, interaction.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, BLOCKS, isSolid, hardnessOf } from './block-types.js';
import { markDirty, steadyTiltDeg } from './keel-balance.js';

const HOTBAR_BLOCKS = [BLOCK.BASALT, BLOCK.STONE, BLOCK.DRIFTWOOD, BLOCK.MOSS, BLOCK.SAND, BLOCK.BRASS, BLOCK.LANTERN, BLOCK.CORAL];

function makeRng() { return Math.random; }

export function createPlayerControls({ camera, canvas, world, islandRoot, mesher, getSeaLevel, getTargetHeight, onWin, onMine, onPlace }) {
  const keys = new Set();
  let locked = false;
  let yaw = 0, pitch = 0;
  const position = new THREE.Vector3(0, 12, 0);
  function spawnAt(x, y, z, yawVal) {
    position.set(x, y, z);
    velocity.set(0, 0, 0);
    yaw = yawVal || 0;
    pitch = 0;
  }
  const velocity = new THREE.Vector3();
  let onGround = false;
  let inWater = false;

  const inventory = new Array(8).fill(0);
  // starting kit
  inventory[0] = 12; // basalt
  inventory[1] = 12; // stone
  inventory[2] = 12; // driftwood
  inventory[3] = 12; // moss
  inventory[6] = 3;  // lanterns
  let selectedSlot = 0;
  let mining = false;
  let mineTarget = null; // {x,y,z}
  let mineProgress = 0;
  let mineHardness = 1;

  // outline mesh for targeted block
  const outlineGeo = new THREE.BoxGeometry(1.02, 1.02, 1.02);
  const outlineMat = new THREE.LineBasicMaterial({ color: 0xffffff });
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(outlineGeo), outlineMat);
  outline.visible = false;
  islandRoot.add(outline);

  // crosshair
  const cross = document.createElement('div');
  cross.style.cssText = 'position:fixed;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;border-radius:50%;pointer-events:none;z-index:5;mix-blend-mode:difference;';
  document.body.appendChild(cross);

  const ghost = document.createElement('div');
  ghost.style.cssText = 'position:fixed;left:50%;top:50%;margin:-28px 0 0 14px;font:12px monospace;pointer-events:none;z-index:7;text-shadow:0 1px 2px #000;';
  document.body.appendChild(ghost);

  // hotbar
  const hotbar = document.createElement('div');
  hotbar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:6px;padding:8px;background:rgba(0,0,0,0.45);border-radius:8px;z-index:6;pointer-events:none;';
  document.body.appendChild(hotbar);
  const slotEls = [];
  for (let i = 0; i < 8; i++) {
    const slot = document.createElement('div');
    slot.style.cssText = 'width:52px;height:52px;border:2px solid #888;border-radius:6px;position:relative;background:rgba(255,255,255,0.08);display:flex;flex-direction:column;align-items:center;justify-content:center;font:10px monospace;color:#fff;';
    const icon = document.createElement('div');
    icon.style.cssText = 'width:24px;height:24px;border-radius:3px;margin-bottom:2px;';
    const info = document.createElement('div');
    info.style.cssText = 'font-size:9px;line-height:1;';
    slot.appendChild(icon);
    slot.appendChild(info);
    hotbar.appendChild(slot);
    slotEls.push({ slot, icon, info });
  }

  function blockColor(id) {
    const info = BLOCKS[id];
    return info && info.colors && info.colors[0] ? '#' + info.colors[0].toString(16).padStart(6, '0') : '#888';
  }

  function updateHotbar() {
    for (let i = 0; i < 8; i++) {
      const id = HOTBAR_BLOCKS[i];
      const info = BLOCKS[id];
      const el = slotEls[i];
      el.icon.style.background = blockColor(id);
      el.info.textContent = `${inventory[i]} ⚖${info.weight}`;
      el.slot.style.borderColor = (i === selectedSlot) ? '#ffd27f' : '#888';
      el.slot.style.background = (i === selectedSlot) ? 'rgba(255,210,127,0.15)' : 'rgba(255,255,255,0.08)';
    }
  }
  updateHotbar();

  // input
  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.code.startsWith('Digit')) {
      const i = +e.code.slice(5) - 1;
      if (i >= 0 && i < 8) { selectedSlot = i; updateHotbar(); }
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    selectedSlot = (selectedSlot + (e.deltaY > 0 ? 1 : -1) + 8) % 8;
    updateHotbar();
  }, { passive: false });

  canvas.addEventListener('click', () => {
    if (!locked) canvas.requestPointerLock();
  });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
  });
  document.addEventListener('mousemove', e => {
    if (!locked) return;
    yaw -= e.movementX * 0.0022;
    pitch -= e.movementY * 0.0022;
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
  });
  canvas.addEventListener('mousedown', e => {
    if (!locked) { canvas.requestPointerLock(); return; }
    if (e.button === 0) mining = true;
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) { mining = false; mineProgress = 0; mineTarget = null; }
  });
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (locked) placeBlock();
  });

  function isSolidLocal(x, y, z) {
    return isSolid(world.blocks.get(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`));
  }

  function aabbCollides(localPos) {
    const hx = 0.3, hz = 0.3, hy = 0.9;
    const minX = Math.floor(localPos.x - hx), maxX = Math.floor(localPos.x + hx);
    const minY = Math.floor(localPos.y - hy), maxY = Math.floor(localPos.y + hy);
    const minZ = Math.floor(localPos.z - hz), maxZ = Math.floor(localPos.z + hz);
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++)
        for (let z = minZ; z <= maxZ; z++) {
          if (isSolid(world.blocks.get(`${x},${y},${z}`))) return true;
        }
    return false;
  }

  function toLocal(v) { return islandRoot.worldToLocal(v.clone()); }
  function toWorld(v) { return islandRoot.localToWorld(v.clone()); }

  // DDA raycast in local space, starting from camera outside any block
  function raycast() {
    const origin = camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const oL = toLocal(origin);
    const dL = dir.clone().applyQuaternion(islandRoot.quaternion.clone().invert()).normalize();

    const maxDist = 6;
    // push start point out of any solid block along the ray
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

    let dist = 0; // param from p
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
    // check player collision
    const blockMin = new THREE.Vector3(nx, ny, nz);
    const blockMax = new THREE.Vector3(nx + 1, ny + 1, nz + 1);
    // player AABB in local space
    const pLocal = toLocal(position.clone());
    const hx = 0.3, hz = 0.3, hy = 0.9;
    const pMin = new THREE.Vector3(pLocal.x - hx, pLocal.y - hy, pLocal.z - hz);
    const pMax = new THREE.Vector3(pLocal.x + hx, pLocal.y + hy, pLocal.z + hz);
    // overlap test
    const overlap = !(blockMax.x <= pMin.x || blockMin.x >= pMax.x ||
      blockMax.y <= pMin.y || blockMin.y >= pMax.y ||
      blockMax.z <= pMin.z || blockMin.z >= pMax.z);
    if (overlap) return;
    world.blocks.set(`${nx},${ny},${nz}`, id);
    mesher.rebuildAt(nx, ny, nz);
    markDirty(world);
    inventory[selectedSlot]--;
    updateHotbar();
    if (onPlace) onPlace(id);
    if (id === BLOCK.LANTERN && getTargetHeight && onWin && ny >= getTargetHeight()) {
      onWin();
    }
  }

  function respawn() {
    const edge = (world.radius || 28) - 6;
    const h = (world.heights && world.heights.get(`${edge},0`)) || 10;
    position.set(edge, h + 2, 0);
    yaw = Math.PI / 2;
    velocity.set(0, 0, 0);
    // lose 20% inventory
    for (let i = 0; i < 8; i++) inventory[i] = Math.floor(inventory[i] * 0.8);
    updateHotbar();
  }

  function update(dt) {
    const seaLevel = getSeaLevel();
    // movement input
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keys.has('KeyW')) move.add(forward);
    if (keys.has('KeyS')) move.sub(forward);
    if (keys.has('KeyD')) move.add(right);
    if (keys.has('KeyA')) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    inWater = position.y < seaLevel + 1.0;

    let speed = keys.has('ShiftLeft') ? 6.5 : 4.0;
    if (inWater) speed = 2.2;

    // horizontal velocity
    velocity.x = move.x * speed;
    velocity.z = move.z * speed;

    // gravity / swim vertical
    if (inWater) {
      if (keys.has('Space')) velocity.y += 12 * dt;
      else if (keys.has('ShiftLeft')) velocity.y -= 12 * dt;
      else velocity.y *= 0.9;
      velocity.y = Math.max(-3, Math.min(3, velocity.y));
    } else {
      velocity.y -= 24 * dt;
      if (velocity.y < -40) velocity.y = -40;
      if (onGround && keys.has('Space')) {
        velocity.y = 8.5;
        onGround = false;
      }
    }

    // integrate with collision per axis
    const localPos = toLocal(position.clone());

    // Transform velocity and position to local space for collision.
    const velLocal = velocity.clone().applyQuaternion(islandRoot.quaternion.clone().invert());
    const posLocal = toLocal(position.clone());

    // X axis
    posLocal.x += velLocal.x * dt;
    if (aabbCollides(posLocal)) {
      posLocal.x -= velLocal.x * dt;
      velLocal.x = 0;
    }
    // Y
    posLocal.y += velLocal.y * dt;
    if (aabbCollides(posLocal)) {
      const wasFalling = velLocal.y < 0;
      posLocal.y -= velLocal.y * dt;
      if (wasFalling) onGround = true;
      else onGround = false;
      velLocal.y = 0;
    } else {
      onGround = false;
    }
    // Z
    posLocal.z += velLocal.z * dt;
    if (aabbCollides(posLocal)) {
      posLocal.z -= velLocal.z * dt;
      velLocal.z = 0;
    }

    // transform back
    const newPos = toWorld(posLocal);
    position.copy(newPos);
    // velocity back
    velocity.copy(velLocal.applyQuaternion(islandRoot.quaternion));

    // respawn if fell into sea far away
    const horiz = Math.hypot(position.x, position.z);
    const radius = world.radius || 28;
    if (position.y < seaLevel - 6 && horiz > radius + 6) {
      respawn();
    }
    // also if too low
    if (position.y < -40) respawn();

    // camera placement
    camera.position.copy(position).add(new THREE.Vector3(0, 0.7, 0));
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    // raycast + outline
    const hit = raycast();
    if (hit) {
      outline.visible = true;
      outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      outline.material.color.setHex(mining ? 0xff4444 : 0xffffff);
      // mining progress
      if (mining) {
        const type = world.blocks.get(`${hit.x},${hit.y},${hit.z}`);
        const seaLevel = getSeaLevel ? getSeaLevel() : -2;
        if (hit.y < seaLevel) { mineProgress = 0; mineTarget = null; }
        else {
        const h = hardnessOf(type) || 1;
        if (mineTarget && (mineTarget.x !== hit.x || mineTarget.y !== hit.y || mineTarget.z !== hit.z)) {
          mineProgress = 0;
        }
        mineTarget = { x: hit.x, y: hit.y, z: hit.z };
        mineHardness = h;
        mineProgress += dt * (1 / h);
        if (mineProgress >= 1) {
          // mine
          const t = world.blocks.get(`${hit.x},${hit.y},${hit.z}`);
          world.blocks.delete(`${hit.x},${hit.y},${hit.z}`);
          mesher.rebuildAt(hit.x, hit.y, hit.z);
          markDirty(world);
          const slot = HOTBAR_BLOCKS.indexOf(t);
          if (slot >= 0) { inventory[slot]++; updateHotbar(); }
          if (onMine) onMine(t);
          mineProgress = 0;
          mineTarget = null;
        }
        }
      } else {
        mineProgress = 0;
      }
    } else {
      outline.visible = false;
      mineProgress = 0;
      mineTarget = null;
    }

    // ghost preview of tilt change if placed
    const id = HOTBAR_BLOCKS[selectedSlot];
    if (inventory[selectedSlot] > 0 && hit && id) {
      const px = hit.x + hit.normal.x;
      const py = hit.y + hit.normal.y;
      const pz = hit.z + hit.normal.z;
      const localPos = toLocal(position.clone());
      const cur = steadyTiltDeg(world, { playerLocal: localPos, driftX: 0, driftZ: 0 });
      const proj = steadyTiltDeg(world, { playerLocal: localPos, driftX: 0, driftZ: 0 }, [{ x: px, y: py, z: pz, type: id }]);
      const delta = proj - cur;
      ghost.style.display = 'block';
      ghost.textContent = `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°`;
      ghost.style.color = delta < 0 ? '#2ecc71' : '#e74c3c';
    } else {
      ghost.style.display = 'none';
    }

    updateHotbar();
  }

  // expose for main/hud
  function spawn(x, y, z, yawVal) { spawnAt(x, y, z, yawVal); }
  function addInventory(slot, count) {
    if (slot < 0 || slot >= 8) return;
    inventory[slot] += count;
    updateHotbar();
  }
  function refreshHotbar() { updateHotbar(); }
  return {
    update,
    position,
    velocity,
    inventory,
    selectedSlot: () => selectedSlot,
    get locked() { return locked; },
    addInventory,
    refreshHotbar,
    spawnAt,
    spawn,
  };
}