// Keel balance: center of mass on the XZ plane drives the island's tilt. No rigid body; smoothed angle.
import { weightOf, isSolid } from './block-types.js';

const SMOOTH = 0.08;
const SPRING = 4.0;
const DAMP = 0.85;
let tiltX = 0, tiltZ = 0;
let velX = 0, velZ = 0;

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

export function applyKeelTilt(world, islandGroup, dt, keel) {
  const com = computeCenterOfMass(world);
  // desired tilt from COM offset (keel point at origin)
  const kx = (keel && keel.x) || 0;
  const kz = (keel && keel.z) || 0;
  const targetX = Math.atan2(com.z - kz, 6) * 0.7;
  const targetZ = -Math.atan2(com.x - kx, 6) * 0.7;
  // spring smoothing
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

export function updateTilt(world, islandGroup, dt) {
  return applyKeelTilt(world, islandGroup, dt);
}

export function checkCapsize(tiltDeg) {
  return tiltDeg > 25;
}

export function getTilt() { return { tiltX, tiltZ }; }