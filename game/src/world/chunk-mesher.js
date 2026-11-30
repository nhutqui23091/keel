// Mesher: face-culled, merged BufferGeometry per 16x16 chunk, canvas-drawn texture atlas.
import * as THREE from '../../vendor/three.module.min.js';
import { BLOCK, BLOCKS, isSolid, weightOf } from './block-types.js';
import { buildBlockAtlas, TILES } from './block-textures.js';

const CHUNK = 16;

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], uvs: [[1, 1], [1, 0], [0, 0], [0, 1]], top: false },
  { dir: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], uvs: [[1, 1], [1, 0], [0, 0], [0, 1]], top: false },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uvs: [[0, 1], [1, 1], [1, 0], [0, 0]], top: true },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]], top: false },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], uvs: [[0, 1], [1, 1], [1, 0], [0, 0]], top: false },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], uvs: [[0, 1], [1, 1], [1, 0], [0, 0]], top: false },
];

function faceJitter(x, y, z) {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return 0.92 + 0.14 * (h - Math.floor(h));
}

const FACE_SHADE = {
  '1,0,0': 0.90, '-1,0,0': 0.80, '0,1,0': 1.00,
  '0,-1,0': 0.62, '0,0,1': 0.94, '0,0,-1': 0.75,
};

export function createChunkMesher(world) {
  const { tex, emTex } = buildBlockAtlas();
  const material = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: emTex, emissive: 0xffffff, emissiveIntensity: 1.15,
    roughness: 0.85, metalness: 0.05, vertexColors: true,
  });
  // WEIGHT VIEW is a data view: no atlas, so the torque tint reads as pure hue
  // lit, so a tinted block still shows its own faces turning away from the sun
  const weightMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const chunks = new Map();
  const group = new THREE.Group();
  group.name = 'islandRoot';

  // WEIGHT VIEW: tint every block by its torque, weight times its lever arm off
  // the keel line. Cool blue close in, gold through the middle, red for the
  // heavy blocks far out; tint.tmax is the real maximum in the world right now.
  const tint = { on: false, tmax: 1 };
  function setWeightView(on, info) {
    tint.on = !!on;
    if (info) tint.tmax = Math.max(1, info.tmax || 1);
  }
  function weightTint(x, z, type) {
    const lever = Math.hypot(x + 0.5, z + 0.5);
    const k = Math.min(1, (weightOf(type) * lever) / tint.tmax);
    let r, g, b;
    if (k < 0.5) {
      const u = k / 0.5;
      r = 0.16 + 0.5 * u; g = 0.42 + 0.4 * u; b = 0.95 - 0.2 * u;
    } else {
      const u = (k - 0.5) / 0.5;
      r = 0.66 + 0.34 * u; g = 0.82 - 0.62 * u; b = 0.36 - 0.3 * u;
    }
    // vertex colours are consumed as linear values: bone them down so the hue
    // that lands on screen is the hue picked above
    return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
  }

  const rebuildQueue = new Set();

  function chunkKey(cx, cz) { return `${cx},${cz}`; }
  function chunkOf(x, z) { return [Math.floor(x / CHUNK), Math.floor(z / CHUNK)]; }

  function hasBlock(x, y, z) {
    if (y < 0) return false;
    return isSolid(world.blocks.get(`${x},${y},${z}`));
  }

  function aoAt(x, y, z, faceDir, corner) {
    // simple AO: count solid neighbors around vertex
    let solid = 0;
    const [dx, dy, dz] = faceDir;
    // base vertex position
    const px = x + (corner[0] ? 1 : 0);
    const py = y + (corner[1] ? 1 : 0);
    const pz = z + (corner[2] ? 1 : 0);
    // sample 3 adjacent cells
    const samples = [
      [px + dx, py, pz],
      [px, py + dy, pz],
      [px, py, pz + dz],
    ];
    for (const [sx, sy, sz] of samples) {
      if (hasBlock(sx, sy, sz)) solid++;
    }
    // also diagonal
    if (hasBlock(px + dx, py + dy, pz) && hasBlock(px + dx, py, pz) && hasBlock(px, py + dy, pz)) solid += 1;
    const ao = 1 - Math.min(0.52, solid * 0.17);
    return ao;
  }

  function buildChunk(cx, cz) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    let vi = 0;
    const seaLevel = (world.seaLevel !== undefined) ? world.seaLevel : -2;

    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const x1 = x0 + CHUNK, z1 = z0 + CHUNK;

    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        let maxY = -1;
        for (let y = 0; y < 64; y++) {
          const t = world.blocks.get(`${x},${y},${z}`);
          if (isSolid(t)) maxY = y;
        }
        for (let y = 0; y <= maxY; y++) {
          const type = world.blocks.get(`${x},${y},${z}`);
          if (!isSolid(type)) continue;
          const drowned = y < seaLevel;
          const cf = drowned ? 0.45 : 1.0;
          const wt = tint.on ? weightTint(x, z, type) : null;
          for (const face of FACES) {
            const [dx, dy, dz] = face.dir;
            const nx = x + dx, ny = y + dy, nz = z + dz;
            if (hasBlock(nx, ny, nz)) continue;
            const tile = type * 2 + (face.top ? 0 : 1);
            const u0 = tile / TILES;
            const u1 = (tile + 1) / TILES;
            const nrm = face.dir;
            for (let i = 0; i < 4; i++) {
              const [ox, oy, oz] = face.corners[i];
              positions.push(x + ox, y + oy, z + oz);
              normals.push(nrm[0], nrm[1], nrm[2]);
              const [uu, vv] = face.uvs[i];
              const u = u0 + (u1 - u0) * uu;
              const v = vv;
              uvs.push(u, v);
              const ao = aoAt(x, y, z, face.dir, face.corners[i]);
              const faceShade = FACE_SHADE[face.dir.join(',')];
              const sh = cf * ao * faceShade * faceJitter(x, y, z);
              if (wt) { const k = 0.55 + 0.45 * ao * faceShade; colors.push(wt[0] * k, wt[1] * k, wt[2] * k); }
              else colors.push(sh, sh, sh);
            }
            indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
            vi += 4;
          }
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    if (positions.length) {
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
    }
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, tint.on ? weightMat : material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function removeChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    const mesh = chunks.get(key);
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
      chunks.delete(key);
    }
  }

  function rebuildChunk(cx, cz) {
    removeChunk(cx, cz);
    const mesh = buildChunk(cx, cz);
    chunks.set(chunkKey(cx, cz), mesh);
    group.add(mesh);
  }

  function buildAll() {
    let minCx = Infinity, maxCx = -Infinity, minCz = Infinity, maxCz = -Infinity;
    for (const k of world.blocks.keys()) {
      const [x, , z] = k.split(',').map(Number);
      const [cx, cz] = chunkOf(x, z);
      minCx = Math.min(minCx, cx); maxCx = Math.max(maxCx, cx);
      minCz = Math.min(minCz, cz); maxCz = Math.max(maxCz, cz);
    }
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        rebuildChunk(cx, cz);
      }
    }
  }

  function enqueueChunk(cx, cz) {
    rebuildQueue.add(chunkKey(cx, cz));
  }

  function rebuildAt(x, y, z) {
    const [cx, cz] = chunkOf(x, z);
    enqueueChunk(cx, cz);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    if (lx === 0) enqueueChunk(cx - 1, cz);
    if (lx === CHUNK - 1) enqueueChunk(cx + 1, cz);
    if (lz === 0) enqueueChunk(cx, cz - 1);
    if (lz === CHUNK - 1) enqueueChunk(cx, cz + 1);
  }

  function requestRebuildAll() {
    let minCx = Infinity, maxCx = -Infinity, minCz = Infinity, maxCz = -Infinity;
    for (const k of world.blocks.keys()) {
      const [x, , z] = k.split(',').map(Number);
      const [cx, cz] = chunkOf(x, z);
      minCx = Math.min(minCx, cx); maxCx = Math.max(maxCx, cx);
      minCz = Math.min(minCz, cz); maxCz = Math.max(maxCz, cz);
    }
    for (let cx = minCx; cx <= maxCx; cx++)
      for (let cz = minCz; cz <= maxCz; cz++)
        rebuildQueue.add(chunkKey(cx, cz));
  }

  function processRebuilds(maxPerFrame = 2) {
    let n = 0;
    for (const key of Array.from(rebuildQueue)) {
      if (n >= maxPerFrame) break;
      rebuildQueue.delete(key);
      const [cx, cz] = key.split(',').map(Number);
      rebuildChunk(cx, cz);
      n++;
    }
    return n;
  }

  return { group, material, atlas: tex, chunks, buildAll, rebuildChunk, rebuildAt, chunkOf, CHUNK, enqueueChunk, requestRebuildAll, processRebuilds, rebuildQueue, setWeightView, get weightView() { return tint.on; } };
}