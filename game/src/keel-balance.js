// Keel balance: center of mass on the XZ plane drives the island's tilt. No rigid body; smoothed angle.
import { weightOf, isSolid } from './block-types.js';

const SMOOTH = 0.08;
const SPRING = 6.0;
const DAMP = 0.9;
const K = 9000;

let tiltX = 0, tiltZ = 0;
let velX = 0, velZ = 0;
let capsizeTimer = 0;

let debugTiltX = 0, debugTiltZ = 0;
let tiltSensitivity = 1;

let cachedWorld = null;
let cachedWX = 0, cachedWZ = 0, cachedW = 0;
let dirty = true;

export function markDirty(world, key, newType, oldType) {
  if (key && world && cachedWorld === world && !dirty) {
    const wOld = (oldType != null) ? weightOf(oldType) : 0;
    const wNew = (newType != null) ? (isSolid(newType) ? weightOf(newType) : 0) : 0;
    // parse coords
    const parts = key.split(',');
    const x = +parts[0], z = +parts[2];
    cachedWX += x * (wNew - wOld);
    cachedWZ += z * (wNew - wOld);
    cachedW += (wNew - wOld);
    if (world) world._dirty = false;
    return;
  }
  dirty = true;
  if (world) world._dirty = true;
  cachedWorld = null;
}

export function computeCenterOfMass(world) {
  if (world && world._dirty) dirty = true;
  if (!dirty && cachedWorld === world) {
    return { x: cachedW ? cachedWX / cachedW : 0, z: cachedW ? cachedWZ / cachedW : 0, weight: cachedW };
  }
  // full recompute
  let wx = 0, wz = 0, wsum = 0;
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, , z] = k.split(',').map(Number);
    const w = weightOf(type);
    wx += x * w; wz += z * w; wsum += w;
  }
  cachedWX = wx; cachedWZ = wz; cachedW = wsum;
  cachedWorld = world;
  dirty = false;
  if (world) world._dirty = false;
  return { x: wsum ? wx / wsum : 0, z: wsum ? wz / wsum : 0, weight: wsum };
}

export function resetKeel() {
  tiltX = 0; tiltZ = 0; velX = 0; velZ = 0; capsizeTimer = 0;
  debugTiltX = 0; debugTiltZ = 0;
  cachedWorld = null; cachedWX = 0; cachedWZ = 0; cachedW = 0; dirty = true;
}

function worldMoment(world) {
  const com = computeCenterOfMass(world);
  return { x: com.x * com.weight, z: com.z * com.weight, weight: com.weight };
}

function deltaMoment(world, opts, extras) {
  const m = worldMoment(world);
  const baseWX = (world && world.baseWX) || 0;
  const baseWZ = (world && world.baseWZ) || 0;
  let dx = m.x - baseWX;
  let dz = m.z - baseWZ;
  if (opts && opts.playerLocal) {
    dx += opts.playerLocal.x * 2;
    dz += opts.playerLocal.z * 2;
  }
  for (const e of (extras || [])) {
    const w = weightOf(e.type);
    dx += e.x * w;
    dz += e.z * w;
  }
  return { x: dx, z: dz };
}

export function steadyTiltDeg(world, opts, extras) {
  const dm = deltaMoment(world, opts || {}, extras || []);
  const driftX = (opts && opts.driftX) || 0;
  const driftZ = (opts && opts.driftZ) || 0;
  const targetX = Math.atan2(dm.z, K) * tiltSensitivity + driftX + debugTiltX;
  const targetZ = -Math.atan2(dm.x, K) * tiltSensitivity + driftZ + debugTiltZ;
  return Math.max(Math.abs(targetX), Math.abs(targetZ)) * 180 / Math.PI;
}

export function applyKeelTilt(world, islandGroup, dt, opts) {
  opts = opts || {};
  const dm = deltaMoment(world, opts);
  const driftX = opts.driftX || 0;
  const driftZ = opts.driftZ || 0;
  const targetX = Math.atan2(dm.z, K) * tiltSensitivity + driftX + debugTiltX;
  const targetZ = -Math.atan2(dm.x, K) * tiltSensitivity + driftZ + debugTiltZ;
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
  return { tiltDeg, tiltX, tiltZ, com: { x: dm.x, z: dm.z } };
}

export function updateTilt(world, islandGroup, dt, opts) {
  return applyKeelTilt(world, islandGroup, dt, opts);
}

export function checkCapsize(tiltDeg, dt) {
  dt = dt || 0;
  if (tiltDeg > 35) {
    capsizeTimer += dt;
    if (capsizeTimer >= 1.5) return true;
  } else {
    capsizeTimer = 0;
  }
  return false;
}

export function getTilt() { return { tiltX, tiltZ }; }

export function setTiltSensitivity(v) { tiltSensitivity = (typeof v === 'number' && v > 0) ? v : 1; }
export function getTiltSensitivity() { return tiltSensitivity; }

export function forceTilt(deg) {
  debugTiltX = (deg || 20) * Math.PI / 180;
  debugTiltZ = 0;
}

export function clearDebugTilt() {
  debugTiltX = 0; debugTiltZ = 0;
}

export function shedLooseBlock(world, mesher, audio) {
  const { tiltX: tx, tiltZ: tz } = getTilt();
  let maxDrop = -Infinity;
  const cands = [];
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, y, z] = k.split(',').map(Number);
    if (isSolid(world.blocks.get(`${x},${y + 1},${z}`))) continue;
    const drop = -tx * z + tz * x;
    if (drop > maxDrop) maxDrop = drop;
    cands.push({ x, y, z, type, drop });
  }
  if (cands.length === 0 || maxDrop <= 0) return false;
  const threshold = maxDrop * 0.6;
  const low = cands.filter(c => c.drop >= threshold);
  if (low.length === 0) return false;
  let best = low[0];
  for (const c of low) {
    if (c.y > best.y || (c.y === best.y && c.drop > best.drop)) best = c;
  }
  world.blocks.delete(`${best.x},${best.y},${best.z}`);
  world.rev = (world.rev || 0) + 1;
  if (mesher && mesher.rebuildAt) mesher.rebuildAt(best.x, best.y, best.z);
  markDirty(world, `${best.x},${best.y},${best.z}`, null, best.type);
  if (audio && audio.splash) audio.splash();
  return true;
}