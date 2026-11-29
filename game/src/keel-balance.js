// Keel balance: center of mass on the XZ plane drives the island's tilt. No rigid body; smoothed angle.
import { weightOf, isSolid } from './block-types.js';

const SMOOTH = 0.08;
const SPRING = 4.0;
const DAMP = 0.85;
let tiltX = 0, tiltZ = 0;
let velX = 0, velZ = 0;
let capsizeTimer = 0;

// cached COM (recomputed only when world is dirty)
let cachedWorld = null;
let cachedCOM = { x: 0, z: 0, weight: 0 };
let dirty = true;

export function markDirty(world) {
  dirty = true;
  if (world) world._dirty = true;
}

export function computeCenterOfMass(world) {
  if (world && world._dirty) dirty = true;
  if (!dirty && cachedWorld === world) return cachedCOM;
  let wx = 0, wz = 0, wsum = 0;
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, , z] = k.split(',').map(Number);
    const w = weightOf(type);
    wx += x * w;
    wz += z * w;
    wsum += w;
  }
  cachedCOM = (wsum === 0) ? { x: 0, z: 0, weight: 0 } : { x: wx / wsum, z: wz / wsum, weight: wsum };
  cachedWorld = world;
  dirty = false;
  if (world) world._dirty = false;
  return cachedCOM;
}

export function resetKeel() {
  tiltX = 0; tiltZ = 0; velX = 0; velZ = 0; capsizeTimer = 0;
  cachedWorld = null; cachedCOM = { x: 0, z: 0, weight: 0 }; dirty = true;
}

// Combined COM including player (weight 2) and optional extras.
function combinedCOM(world, opts, extras) {
  const com = computeCenterOfMass(world);
  let wx = com.x * com.weight;
  let wz = com.z * com.weight;
  let wsum = com.weight;
  for (const e of (extras || [])) {
    const w = weightOf(e.type);
    wx += e.x * w; wz += e.z * w; wsum += w;
  }
  if (opts && opts.playerLocal) {
    wx += opts.playerLocal.x * 2;
    wz += opts.playerLocal.z * 2;
    wsum += 2;
  }
  if (wsum === 0) return { x: 0, z: 0, weight: 0 };
  return { x: wx / wsum, z: wz / wsum, weight: wsum };
}

export function steadyTiltDeg(world, opts, extras) {
  const com = combinedCOM(world, opts || {}, extras || []);
  const kx = 0, kz = 0;
  const driftX = (opts && opts.driftX) || 0;
  const driftZ = (opts && opts.driftZ) || 0;
  const targetX = Math.atan2(com.z - kz, 6) * 0.7 + driftX;
  const targetZ = -Math.atan2(com.x - kx, 6) * 0.7 + driftZ;
  return Math.max(Math.abs(targetX), Math.abs(targetZ)) * 180 / Math.PI;
}

export function applyKeelTilt(world, islandGroup, dt, opts) {
  opts = opts || {};
  const com = combinedCOM(world, opts);
  const kx = 0, kz = 0;
  const driftX = opts.driftX || 0;
  const driftZ = opts.driftZ || 0;
  const targetX = Math.atan2(com.z - kz, 6) * 0.7 + driftX;
  const targetZ = -Math.atan2(com.x - kx, 6) * 0.7 + driftZ;
  const ax = (targetX - tiltX) * SPRING;
  const az = (targetZ - tiltZ) * SPRING;
  velX += ax * dt;
  velZ += az * dt;
  velX *= DAMP;
  velZ *= DAMP;
  tiltX += velX * dt;
  tiltZ += velZ * dt;
  islandGroup.rotation.x = tiltX;
  islandGroup.rotation.z = tiltZ;
  const tiltDeg = Math.max(Math.abs(tiltX), Math.abs(tiltZ)) * 180 / Math.PI;
  return { tiltDeg, tiltX, tiltZ, com };
}

export function updateTilt(world, islandGroup, dt, opts) {
  return applyKeelTilt(world, islandGroup, dt, opts);
}

export function checkCapsize(tiltDeg, dt) {
  dt = dt || 0;
  if (tiltDeg > 25) {
    capsizeTimer += dt;
    if (capsizeTimer >= 1.5) return true;
  } else {
    capsizeTimer = 0;
  }
  return false;
}

export function getTilt() { return { tiltX, tiltZ }; }

export function shedLooseBlock(world, mesher, audio) {
  const { tiltX: tx, tiltZ: tz } = getTilt();
  // drop value: higher = lower side
  let maxDrop = -Infinity;
  const cands = [];
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, y, z] = k.split(',').map(Number);
    if (isSolid(world.blocks.get(`${x},${y + 1},${z}`))) continue; // only loose (top) blocks
    const drop = -tx * z + tz * x;
    if (drop > maxDrop) maxDrop = drop;
    cands.push({ x, y, z, type, drop });
  }
  if (cands.length === 0 || maxDrop <= 0) return false;
  const threshold = maxDrop * 0.6;
  const low = cands.filter(c => c.drop >= threshold);
  if (low.length === 0) return false;
  // highest loose block on lowest edge
  let best = low[0];
  for (const c of low) {
    if (c.y > best.y || (c.y === best.y && c.drop > best.drop)) best = c;
  }
  world.blocks.delete(`${best.x},${best.y},${best.z}`);
  if (mesher && mesher.rebuildAt) mesher.rebuildAt(best.x, best.y, best.z);
  markDirty(world);
  if (audio && audio.splash) audio.splash();
  return true;
}