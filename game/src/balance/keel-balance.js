// Keel balance: center of mass on the XZ plane drives the island's tilt. No rigid body; smoothed angle.
import { weightOf, isSolid } from '../world/block-types.js';

const SMOOTH = 0.08;
const SPRING = 6.0;
const DAMP = 0.9;
const K = 9000;

let tiltX = 0, tiltZ = 0;
let velX = 0, velZ = 0;
let capsizeTimer = 0;

let debugTiltX = 0, debugTiltZ = 0;
let tiltSensitivity = 1;

// World mass, moment and maximum height are kept as running totals. Every block
// mutation updates them in O(1); only removing the current top row falls back to
// one scan so a deleted peak does not leave a stale height behind.
export function initWorldTotals(world) {
  if (!world) return;
  // The load added since launch is what the solver tilts on: deltaMoment is the
  // island's moment minus the baseline it was generated with, so these totals
  // start at zero and every block edit moves them in O(1).
  world.loadPort = 0; world.loadStar = 0;
  world.leverPort = 0; world.leverStar = 0;
  world.loadMX = 0; world.loadMZ = 0;
  let mass = 0, mx = 0, mz = 0, maxH = 0;
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, y, z] = k.split(',').map(Number);
    const w = weightOf(type);
    mass += w; mx += x * w; mz += z * w;
    if (y + 1 > maxH) maxH = y + 1;
  }
  world.mass = mass;
  world.momentX = mx;
  world.momentZ = mz;
  world.maxHeight = maxH;
  world._dirty = false;
}

function recomputeMaxHeight(world) {
  let m = 0;
  for (const k of world.blocks.keys()) {
    const y = +k.split(',')[1];
    if (y + 1 > m) m = y + 1;
  }
  world.maxHeight = m;
}

export function updateWorldTotals(world, x, y, z, oldType, newType) {
  if (!world) return;
  if (typeof world.mass !== 'number') { initWorldTotals(world); return; }
  const oldW = (oldType != null) ? (isSolid(oldType) ? weightOf(oldType) : 0) : 0;
  const newW = (newType != null) ? (isSolid(newType) ? weightOf(newType) : 0) : 0;
  const dw = newW - oldW;
  if (dw !== 0) {
    world.mass += dw;
    world.momentX += x * dw;
    world.momentZ += z * dw;
    if (x < 0) { world.loadPort += dw; world.leverPort += x * dw; }
    else { world.loadStar += dw; world.leverStar += x * dw; }
    world.loadMX += x * dw;
    world.loadMZ += z * dw;
  }
  if (newW !== 0 && y + 1 > world.maxHeight) world.maxHeight = y + 1;
  else if (newW === 0 && oldW !== 0 && y + 1 >= world.maxHeight) recomputeMaxHeight(world);
}

export function markDirty(world, key, newType, oldType) {
  if (!key || !world) return;
  const parts = key.split(',');
  updateWorldTotals(world, +parts[0], +parts[1], +parts[2], oldType, newType);
}

// What a reader is shown: the load added since launch per side, the lever arm
// each load carries, and the net out-lever the solver is actually tilting on.
// All four come from the same totals deltaMoment uses, so the HUD, the capsize
// card and the weight view can never disagree with the roll.
export function loadSummary(world) {
  const baseWX = (world && world.baseWX) || 0;
  const baseWZ = (world && world.baseWZ) || 0;
  const com = computeCenterOfMass(world);
  const dx = com.x * com.weight - baseWX;
  const dz = com.z * com.weight - baseWZ;
  const port = (world && world.loadPort) || 0;
  const star = (world && world.loadStar) || 0;
  const portLever = port ? -(world.leverPort || 0) / port : 0;
  const starLever = star ? (world.leverStar || 0) / star : 0;
  // the added load's own centre, in metres off the keel: this is the lever the
  // card, the arrow and the roll chart are all talking about
  const totalLoad = Math.abs(port) + Math.abs(star);
  const loadMX = (world && world.loadMX) || 0;
  const loadMZ = (world && world.loadMZ) || 0;
  const loadLever = totalLoad > 0.5 ? Math.hypot(loadMX, loadMZ) / totalLoad : Math.hypot(com.x, com.z);
  return {
    port, star, portLever, starLever,
    netLever: Math.abs(dx),
    leverArm: loadLever,
    loadX: totalLoad > 0 ? loadMX / totalLoad : com.x,
    loadZ: totalLoad > 0 ? loadMZ / totalLoad : com.z,
    side: dx < 0 ? 'PORT' : 'STBD',
    comX: com.x, comZ: com.z, mass: com.weight,
  };
}

export function computeCenterOfMass(world) {
  if (world && typeof world.mass === 'number') {
    return { x: world.mass ? world.momentX / world.mass : 0, z: world.mass ? world.momentZ / world.mass : 0, weight: world.mass };
  }
  // fallback for a world built before totals were initialised
  let wx = 0, wz = 0, wsum = 0;
  for (const [k, type] of world.blocks) {
    if (!isSolid(type)) continue;
    const [x, , z] = k.split(',').map(Number);
    const w = weightOf(type);
    wx += x * w; wz += z * w; wsum += w;
  }
  return { x: wsum ? wx / wsum : 0, z: wsum ? wz / wsum : 0, weight: wsum };
}

export function resetKeel() {
  tiltX = 0; tiltZ = 0; velX = 0; velZ = 0; capsizeTimer = 0;
  debugTiltX = 0; debugTiltZ = 0;
}

function deltaMoment(world, opts, extras) {
  const com = computeCenterOfMass(world);
  const m = { x: com.x * com.weight, z: com.z * com.weight, weight: com.weight };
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

function steadyFromMoment(dm, opts) {
  const driftX = (opts && opts.driftX) || 0;
  const driftZ = (opts && opts.driftZ) || 0;
  const targetX = Math.atan2(dm.z, K) * tiltSensitivity + driftX + debugTiltX;
  const targetZ = -Math.atan2(dm.x, K) * tiltSensitivity + driftZ + debugTiltZ;
  return Math.max(Math.abs(targetX), Math.abs(targetZ)) * 180 / Math.PI;
}

export function steadyTiltDeg(world, opts, extras) {
  return steadyFromMoment(deltaMoment(world, opts || {}, extras || []), opts);
}

// Delta for placing one extra block, without scanning the world twice.
export function placementTiltDelta(world, opts, block) {
  const dm = deltaMoment(world, opts || {}, []);
  const w = weightOf(block.type);
  const projected = { x: dm.x + block.x * w, z: dm.z + block.z * w };
  return steadyFromMoment(projected, opts) - steadyFromMoment(dm, opts);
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
  tiltX = debugTiltX; tiltZ = 0;
  velX = 0; velZ = 0;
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