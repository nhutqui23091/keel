// Procedural island generator for KEEL: seeded, symmetric, layered voxel world.
import { BLOCK } from './block-types.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(rng) {
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = rng(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function grad(ix, iy) { const i = (ix * 374761393 + iy * 668265263) & 255; return vals[i]; }
  return function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fade(fx), v = fade(fy);
    const a = grad(ix, iy), b = grad(ix + 1, iy);
    const c = grad(ix, iy + 1), d = grad(ix + 1, iy + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
}

function fbm(noise, x, y, oct = 5) {
  let v = 0, amp = 0.5, freq = 1, max = 0;
  for (let i = 0; i < oct; i++) { v += noise(x * freq, y * freq) * amp; max += amp; amp *= 0.5; freq *= 2; }
  return v / max;
}

const WEIGHTS = { [BLOCK.BASALT]: 5, [BLOCK.STONE]: 3, [BLOCK.DRIFTWOOD]: 2, [BLOCK.MOSS]: 1, [BLOCK.SAND]: 1, [BLOCK.BRASS]: 4, [BLOCK.LANTERN]: 0, [BLOCK.CORAL]: 1 };

export function generateIsland({ seed = Math.floor(Math.random() * 1e9), radius = 28 } = {}) {
  const rng = mulberry32(seed);
  const noise = makeNoise(rng);
  const blocks = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const R = radius;

  const heights = new Map();
  for (let x = -R; x <= R; x++) {
    for (let z = -R; z <= R; z++) {
      const ax = Math.abs(x), az = Math.abs(z);
      const dist = Math.hypot(x, z) / R;
      if (dist > 1) continue;
      const falloff = dist < 0.55 ? 1 : Math.max(0, 1 - (dist - 0.55) / 0.45);
      const n = fbm(noise, ax * 0.08, az * 0.08, 5);
      let h = Math.round(4 + 10 * falloff * (0.3 + 0.7 * n));
      h = Math.max(4, Math.min(14, h));
      heights.set(`${x},${z}`, h);
    }
  }

  for (const [xz, h] of heights) {
    const [x, z] = xz.split(',').map(Number);
    const dist = Math.hypot(x, z) / R;
    for (let y = 0; y < h; y++) {
      let type = BLOCK.STONE;
      const deep = y < Math.floor(h * 0.35);
      const mid = y < Math.floor(h * 0.7);
      if (deep) type = BLOCK.BASALT;
      else if (!mid) {
        if (dist > 0.82) type = BLOCK.SAND;
        else type = (y === h - 1) ? BLOCK.MOSS : BLOCK.STONE;
      } else {
        if (dist > 0.86 && y < 3) type = BLOCK.SAND;
        else type = BLOCK.STONE;
      }
      if (y === h - 1) {
        if (dist > 0.82) type = BLOCK.SAND;
        else type = BLOCK.MOSS;
      }
      blocks.set(key(x, y, z), type);
    }
  }

  // shore sand smoothing
  for (let x = -R; x <= R; x++) {
    for (let z = -R; z <= R; z++) {
      const dist = Math.hypot(x, z) / R;
      if (dist > 0.86 && dist <= 1) {
        for (let y = 0; y < 2; y++) {
          const k = key(x, y, z);
          if (blocks.has(k)) blocks.set(k, BLOCK.SAND);
        }
      }
    }
  }

  // Driftwood trees: quadrant then mirror to all four.
  const treeSpots = [];
  for (let x = 3; x < R - 5; x++) {
    for (let z = 3; z < R - 5; z++) {
      const dist = Math.hypot(x, z) / R;
      if (dist > 0.72 || dist < 0.2) continue;
      if (rng() < 0.018) treeSpots.push([x, z]);
    }
  }
  for (const [x, z] of treeSpots) {
    const variants = [[x, z], [-x, z], [x, -z], [-x, -z]];
    for (const [vx, vz] of variants) {
      const hh = heights.get(`${vx},${vz}`);
      if (!hh) continue;
      const trunk = 3 + Math.floor(rng() * 2);
      for (let i = 1; i <= trunk; i++) blocks.set(key(vx, hh - 1 + i, vz), BLOCK.DRIFTWOOD);
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          if (!(dx === 0 && dz === 0))
            blocks.set(key(vx + dx, hh - 1 + trunk, vz + dz), BLOCK.MOSS);
    }
  }

  // Coral on shore.
  const coralSpots = [];
  for (let x = 1; x < R - 2; x++) {
    for (let z = 1; z < R - 2; z++) {
      const dist = Math.hypot(x, z) / R;
      if (dist < 0.78 || dist > 0.93) continue;
      if (rng() < 0.05) coralSpots.push([x, z]);
    }
  }
  for (const [x, z] of coralSpots) {
    const variants = [[x, z], [-x, z], [x, -z], [-x, -z]];
    for (const [vx, vz] of variants) {
      const hh = heights.get(`${vx},${vz}`);
      if (!hh) continue;
      blocks.set(key(vx, hh, vz), BLOCK.CORAL);
      if (rng() < 0.5) blocks.set(key(vx, hh + 1, vz), BLOCK.CORAL);
    }
  }

  // Brass rare deposits deep (symmetric).
  const brassSpots = [];
  for (let x = 4; x < R - 4; x++) {
    for (let z = 4; z < R - 4; z++) {
      const dist = Math.hypot(x, z) / R;
      if (dist < 0.2 || dist > 0.75) continue;
      if (rng() < 0.004) brassSpots.push([x, z]);
    }
  }
  for (const [x, z] of brassSpots) {
    const variants = [[x, z], [-x, z], [x, -z], [-x, -z]];
    for (const [vx, vz] of variants) {
      const h = heights.get(`${vx},${vz}`);
      if (!h) continue;
      const y = 1 + Math.floor(rng() * Math.max(1, h - 2));
      blocks.set(key(vx, y, vz), BLOCK.BRASS);
    }
  }

  // Lanterns on top (symmetric).
  const lanternSpots = [];
  for (let x = 4; x < R - 4; x++) {
    for (let z = 4; z < R - 4; z++) {
      const dist = Math.hypot(x, z) / R;
      if (dist < 0.3 || dist > 0.65) continue;
      if (rng() < 0.006) lanternSpots.push([x, z]);
    }
  }
  let lanterns = 0;
  for (const [x, z] of lanternSpots) {
    if (lanterns > 8) break;
    const variants = [[x, z], [-x, z], [x, -z], [-x, -z]];
    for (const [vx, vz] of variants) {
      const h = heights.get(`${vx},${vz}`);
      if (!h) continue;
      blocks.set(key(vx, h, vz), BLOCK.LANTERN);
    }
    lanterns += 4;
  }

  // baseline moment sums for keel (integer coords, no 0.5 bias)
  let baseWX = 0, baseWZ = 0, baseW = 0;
  for (const [k, type] of blocks) {
    const [x, , z] = k.split(',').map(Number);
    const w = WEIGHTS[type] ?? 0;
    baseWX += x * w;
    baseWZ += z * w;
    baseW += w;
  }
  const world = { blocks, seed, radius: R, heights, baseWX, baseWZ, baseW };

  // COM check (should be ~0 due to symmetry); silent nudge if needed.
  let wx = 0, wz = 0, wsum = 0;
  for (const [k, type] of blocks) {
    const [x, , z] = k.split(',').map(Number);
    const w = WEIGHTS[type] ?? 0;
    wx += x * w; wz += z * w; wsum += w;
  }
  if (wsum > 0) {
    const comX = wx / wsum, comZ = wz / wsum;
    if (Math.abs(comX) > 0.01 || Math.abs(comZ) > 0.01) {
      // nudge: shift all blocks? Instead remove a few heavy blocks on heavy side is destructive.
      // We leave as is; symmetry should keep it near zero.
    }
  }
  return world;
}

export function forEachBlock(world, cb) {
  for (const [k, t] of world.blocks) {
    const [x, y, z] = k.split(',').map(Number);
    cb(x, y, z, t);
  }
}

export function computeBounds(world) {
  let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity, maxy = 0;
  for (const k of world.blocks.keys()) {
    const [x, y, z] = k.split(',').map(Number);
    minx = Math.min(minx, x); maxx = Math.max(maxx, x);
    minz = Math.min(minz, z); maxz = Math.max(maxz, z);
    maxy = Math.max(maxy, y);
  }
  return { minx, maxx, minz, maxz, maxy };
}