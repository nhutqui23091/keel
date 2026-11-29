// Keel balance: center of mass on the XZ plane drives the island's tilt. No rigid body; smoothed angle.
import { weightOf, isSolid } from './block-types.js';

const SMOOTH = 0.08;
let tiltX = 0; // radians, rotation around Z? We'll store as {x,z}
let tiltZ = 0;

export function computeCenterOfMass(world) {
  let wx = 0, wz = 0, wsum = 0;
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, y, z] = k.split(',').map(Number);
    const w = weightOf(type);
    wx += x * w;
    wz += z * w;
    wsum += w;
  }
  if (wsum === 0) return { x: 0, z: 0, weight: 0 };
  return { x: wx / wsum, z: wz / wsum, weight: wsum };
}

export function updateTilt(world, islandGroup, dt) {
  const com = computeCenterOfMass(world);
  // offset from island center (origin) -> desired tilt
  const targetX = Math.atan2(com.z, 4) * 0.6; // pitch
  const targetZ = -Math.atan2(com.x, 4) * 0.6; // roll
  tiltX += (targetX - tiltX) * (1 - Math.exp(-SMOOTH * 60 * dt));
  tiltZ += (targetZ - tiltZ) * (1 - Math.exp(-SMOOTH * 60 * dt));
  islandGroup.rotation.x = tiltX;
  islandGroup.rotation.z = tiltZ;
  const tiltDeg = Math.max(Math.abs(tiltX), Math.abs(tiltZ)) * 180 / Math.PI;
  return { tiltDeg, tiltX, tiltZ, com };
}

export function checkCapsize(tiltDeg) {
  return tiltDeg > 25;
}

export function getTilt() { return { tiltX, tiltZ }; }