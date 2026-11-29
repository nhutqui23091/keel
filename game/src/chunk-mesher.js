// Mesher: face-culled, merged BufferGeometry per 16x16 chunk, canvas-drawn texture atlas.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCK, BLOCKS, isSolid } from './block-types.js';

const CHUNK = 16;
const TILE = 16;
const TILES = 9; // block ids 0..8

function rngFor(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILES * TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  const emCanvas = document.createElement('canvas');
  emCanvas.width = TILES * TILE;
  emCanvas.height = TILE;
  const ectx = emCanvas.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, emCanvas.width, emCanvas.height);

  for (let id = 0; id < TILES; id++) {
    const info = BLOCKS[id];
    const ox = id * TILE;
    if (!info || id === BLOCK.AIR) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(ox, 0, TILE, TILE);
      continue;
    }
    const r = rngFor(id * 997 + 1);
    const base = info.colors[0] ?? 0x888888;
    const [br, bg, bb] = hexToRgb(base);
    // base fill with per-pixel noise
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const v = r();
        const ci = Math.floor(v * info.colors.length);
        const c = info.colors[ci] ?? base;
        const [cr, cg, cb] = hexToRgb(c);
        const shade = 0.85 + (r() - 0.5) * 0.3;
        ctx.fillStyle = `rgb(${Math.round(cr * shade)},${Math.round(cg * shade)},${Math.round(cb * shade)})`;
        ctx.fillRect(ox + x, y, 1, 1);
      }
    }
    // speckles
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(r() * TILE);
      const y = Math.floor(r() * TILE);
      const c = info.colors[Math.floor(r() * info.colors.length)] ?? base;
      const [cr, cg, cb] = hexToRgb(c);
      ctx.fillStyle = `rgb(${Math.min(255, cr + 30)},${Math.min(255, cg + 30)},${Math.min(255, cb + 30)})`;
      ctx.fillRect(ox + x, y, 1, 1);
    }
    // darker edges
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(ox, 0, TILE, 1);
    ctx.fillRect(ox, TILE - 1, TILE, 1);
    ctx.fillRect(ox, 0, 1, TILE);
    ctx.fillRect(ox + TILE - 1, 0, 1, TILE);

    if (info.emissive) {
      const [er, eg, eb] = hexToRgb(info.emissive);
      // glow center
      for (let y = 4; y < 12; y++) {
        for (let x = 4; x < 12; x++) {
          const d = Math.hypot(x - 7.5, y - 7.5);
          const a = Math.max(0, 1 - d / 5);
          ctx.fillStyle = `rgba(${er},${eg},${eb},${0.5 + a * 0.5})`;
          ctx.fillRect(ox + x, y, 1, 1);
          ectx.fillStyle = `rgb(${Math.round(er * a)},${Math.round(eg * a)},${Math.round(eb * a)})`;
          ectx.fillRect(ox + x, y, 1, 1);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const emTex = new THREE.CanvasTexture(emCanvas);
  emTex.magFilter = THREE.NearestFilter;
  emTex.minFilter = THREE.NearestFilter;
  return { tex, emTex };
}

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], uvs: [[1,1],[1,0],[0,0],[0,1]] },
  { dir: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], uvs: [[1,1],[1,0],[0,0],[0,1]] },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uvs: [[0,1],[1,1],[1,0],[0,0]] },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uvs: [[0,0],[1,0],[1,1],[0,1]] },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], uvs: [[0,1],[1,1],[1,0],[0,0]] },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], uvs: [[0,1],[1,1],[1,0],[0,0]] },
];

export function createChunkMesher(world) {
  const { tex, emTex } = buildAtlas();
  const material = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: emTex, emissive: 0xffffff, emissiveIntensity: 0.7,
    roughness: 0.85, metalness: 0.05, vertexColors: true,
  });

  const chunks = new Map();
  const group = new THREE.Group();
  group.name = 'islandRoot';

  function chunkKey(cx, cz) { return `${cx},${cz}`; }
  function chunkOf(x, z) { return [Math.floor(x / CHUNK), Math.floor(z / CHUNK)]; }

  function hasBlock(x, y, z) {
    if (y < 0) return false;
    return isSolid(world.blocks.get(`${x},${y},${z}`));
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
          const tile = type;
          const u0 = tile / TILES;
          const u1 = (tile + 1) / TILES;
          const drowned = y < seaLevel;
          const cf = drowned ? 0.45 : 1.0;
          for (const face of FACES) {
            const [dx, dy, dz] = face.dir;
            const nx = x + dx, ny = y + dy, nz = z + dz;
            if (hasBlock(nx, ny, nz)) continue;
            const nrm = face.dir;
            for (let i = 0; i < 4; i++) {
              const [ox, oy, oz] = face.corners[i];
              positions.push(x + ox, y + oy, z + oz);
              normals.push(nrm[0], nrm[1], nrm[2]);
              const [uu, vv] = face.uvs[i];
              const u = u0 + (u1 - u0) * uu;
              const v = vv;
              uvs.push(u, v);
              colors.push(cf, cf, cf);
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

    const mesh = new THREE.Mesh(geo, material);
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

  function rebuildAt(x, y, z) {
    const [cx, cz] = chunkOf(x, z);
    rebuildChunk(cx, cz);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    if (lx === 0) rebuildChunk(cx - 1, cz);
    if (lx === CHUNK - 1) rebuildChunk(cx + 1, cz);
    if (lz === 0) rebuildChunk(cx, cz - 1);
    if (lz === CHUNK - 1) rebuildChunk(cx, cz + 1);
  }

  return { group, material, atlas: tex, chunks, buildAll, rebuildChunk, rebuildAt, chunkOf, CHUNK };
}