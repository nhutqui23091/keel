// Hand-drawn 16x16 block atlas. Every tile is painted in code with a 4-5 tone
// palette and one readable motif per block. Lantern, brass and float-moss carry
// an emissive companion tile so they glow at dusk.
import * as THREE from '../../vendor/three.module.min.js';
import { BLOCK, BLOCKS } from './block-types.js';

export const TILE = 16;
export const BLOCKS_COUNT = 12;
export const TILES = BLOCKS_COUNT * 2; // top + side per block

function rngFor(seed) {
  let a = (seed * 2654435761) >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dot(ctx, ox, x, y, c) { ctx.fillStyle = c; ctx.fillRect(ox + x, y, 1, 1); }
function box(ctx, ox, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(ox + x, y, w, h); }
function speckle(ctx, ox, pal, rnd, n) {
  for (let i = 0; i < n; i++) dot(ctx, ox, Math.floor(rnd() * TILE), Math.floor(rnd() * TILE), pal[Math.floor(rnd() * pal.length)]);
}
function noiseFill(ctx, ox, pal, rnd) {
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++)
      dot(ctx, ox, x, y, pal[Math.floor(rnd() * pal.length)]);
}

// ---- per-block painters ---------------------------------------------------
const BASALT = ['#25252f', '#2b2b36', '#33333f', '#212129', '#393945'];
const STONE_B = ['#6e6a62', '#7c786f', '#8a867c', '#5f5b54', '#96918a'];
const WOOD = ['#6b4423', '#7c5129', '#5a3719', '#8a5c30', '#4a2c12'];
const SOIL = ['#5a3a1b', '#4d3016', '#674224', '#734a28'];
const MOSS = ['#6fbf3a', '#7fcb44', '#63b234', '#87d14a'];
const SAND = ['#dcc78e', '#d2bb80', '#e6d5a2', '#c9b076'];
const BRASS = ['#b8860b', '#d4a017', '#9a7308', '#e8be4e', '#7a5c06'];
const CORAL = ['#e05a5a', '#f07a72', '#c94040', '#ff9c94', '#a83030'];
const LEAF = ['#4E9A3A', '#5EA83C', '#7FBF4A', '#6DB043', '#8FCB55'];
const LEAF_TIP = ['#d9c451', '#e8d878', '#c4ae3e'];
const FLOAT = ['#9ffee0', '#6fe8c0', '#c8fff0', '#4fc9a8', '#e6fff8'];
const CRATE = ['#c08a2e', '#d9a441', '#a9741f', '#eac76a', '#8a5c14'];

function paintBasalt(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, BASALT, rnd);
  // hexagonal cooling cracks
  const centers = top ? [[8, 8], [1, 3], [14, 4], [4, 14]] : [[3, 8], [11, 8], [7, 15]];
  for (const [cx, cy] of centers) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const b = ((i + 1) / 6) * Math.PI * 2 + 0.4;
      for (let s = 0; s < 5; s++) {
        const p = s / 5;
        const x = Math.round(cx + Math.cos(a + (b - a) * p) * 4.6);
        const y = Math.round(cy + Math.sin(a + (b - a) * p) * 4.6);
        if (x >= 0 && x < TILE && y >= 0 && y < TILE) dot(ctx, ox, x, y, '#1a1a22');
      }
    }
  }
  speckle(ctx, ox, ['#44445a', '#3a3a48'], rnd, 5);
}

function paintStone(ctx, ox, top, rnd) {
  if (top) {
    noiseFill(ctx, ox, STONE_B, rnd);
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rnd() * 13), y = Math.floor(rnd() * 13);
      box(ctx, ox, x, y, 3, 2, '#9a958c');
      box(ctx, ox, x, y + 2, 3, 1, '#585349');
    }
  } else {
    // calm horizontal strata: no vertical joints, so stacked faces never stripe
    noiseFill(ctx, ox, STONE_B, rnd);
    for (let row = 0; row < 3; row++) {
      const y = row * 5 + (row ? 1 : 0);
      for (let x = 0; x < TILE; x++) {
        if (rnd() < 0.72) dot(ctx, ox, x, y, '#565149');
        if (rnd() < 0.28) dot(ctx, ox, x, y + 1, '#8d8981');
      }
    }
  }
  speckle(ctx, ox, ['#9a958c', '#615d55'], rnd, 6);
}

function paintWood(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, WOOD, rnd);
  if (top) {
    // cut rings
    for (let r = 6; r > 0; r -= 2) {
      for (let a = 0; a < 40; a++) {
        const ang = (a / 40) * Math.PI * 2;
        const x = Math.round(8 + Math.cos(ang) * r), y = Math.round(8 + Math.sin(ang) * r);
        if (x >= 0 && x < TILE && y >= 0 && y < TILE) dot(ctx, ox, x, y, r > 3 ? '#8a5c30' : '#4a2c12');
      }
    }
  } else {
    // long grain
    for (let i = 0; i < 5; i++) {
      const y = Math.floor(rnd() * TILE);
      for (let x = 0; x < TILE; x++) if (rnd() < 0.8) dot(ctx, ox, x, y, rnd() < 0.5 ? '#4a2c12' : '#8a5c30');
    }
    // knots
    const kx = 3 + Math.floor(rnd() * 10), ky = 3 + Math.floor(rnd() * 10);
    box(ctx, ox, kx, ky, 2, 2, '#3a2210');
    dot(ctx, ox, kx + 1, ky, '#8a5c30');
  }
}

function paintMoss(ctx, ox, top, rnd) {
  if (top) {
    noiseFill(ctx, ox, MOSS, rnd);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(ox, 0, TILE, TILE);
    for (let i = 0; i < 7; i++) {
      const x = Math.floor(rnd() * 14), y = Math.floor(rnd() * 14);
      box(ctx, ox, x, y, 2, 1, '#9be05c');
      dot(ctx, ox, x + (rnd() < 0.5 ? 0 : 1), y + 1, '#3d7a20');
    }
    speckle(ctx, ox, ['#5cb02f', '#a8ec70'], rnd, 10);
  } else {
    noiseFill(ctx, ox, SOIL, rnd);
    for (let x = 0; x < TILE; x++) {
      const depth = 3 + Math.floor(rnd() * 3);
      for (let y = 0; y < depth; y++) dot(ctx, ox, x, y, MOSS[Math.floor(rnd() * MOSS.length)]);
    }
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rnd() * TILE);
      const y = 3 + Math.floor(rnd() * 3);
      dot(ctx, ox, x, y, '#4e9a2a');
      dot(ctx, ox, x, y + 1, '#3d7a20');
    }
    speckle(ctx, ox, ['#3a2410', '#674224'], rnd, 8);
  }
}

function paintSand(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, SAND, rnd);
  for (let row = 1; row < TILE; row += 4) {
    for (let x = 0; x < TILE; x++) {
      const y = row + Math.round(Math.sin((x + (top ? 0 : 3)) * 0.9) * 1.2);
      if (y >= 0 && y < TILE) dot(ctx, ox, x, y, '#bfa46a');
      const y2 = y + 1;
      if (y2 >= 0 && y2 < TILE && x % 2 === 0) dot(ctx, ox, x, y2, '#f0e2b4');
    }
  }
  speckle(ctx, ox, ['#f3e7bc', '#b9a06a'], rnd, 6);
}

function paintBrass(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, BRASS, rnd);
  // plate seams
  box(ctx, ox, 0, 7, TILE, 1, '#6b4f06');
  box(ctx, ox, 7, 0, 1, TILE, '#6b4f06');
  // plate highlight on the top edge of each plate
  box(ctx, ox, 0, 0, 7, 1, '#e8be4e');
  box(ctx, ox, 8, 8, 8, 1, '#e8be4e');
  // rivets
  const rivets = top ? [[2, 2], [13, 2], [2, 13], [13, 13], [8, 5], [5, 10]] : [[2, 4], [13, 4], [2, 11], [13, 11]];
  for (const [x, y] of rivets) {
    dot(ctx, ox, x, y, '#ffe9a8');
    dot(ctx, ox, x + 1, y + 1, '#6b4f06');
  }
  speckle(ctx, ox, ['#f0cc6a', '#8a6808'], rnd, 5);
}

function paintLantern(ctx, ox, top, rnd) {
  // brass frame
  box(ctx, ox, 0, 0, TILE, TILE, '#6b4e14');
  box(ctx, ox, 1, 1, 14, 14, '#3a2a08');
  // glowing glass panes
  for (let [x, y, w, h] of [[2, 2, 5, 5], [9, 2, 5, 5], [2, 9, 5, 5], [9, 9, 5, 5]]) {
    const cx = ox + x + w / 2, cy = y + h / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 4.2);
    g.addColorStop(0, '#FFFCE6');
    g.addColorStop(0.45, '#FFE08A');
    g.addColorStop(1, '#C97A12');
    ctx.fillStyle = g;
    ctx.fillRect(ox + x, y, w, h);
  }
  box(ctx, ox, 0, 0, TILE, 1, '#8a6a20');
  if (top) {
    box(ctx, ox, 6, 6, 4, 4, '#FFE9A8');
    box(ctx, ox, 7, 5, 2, 6, '#6b4e14');
  }
  speckle(ctx, ox, ['#FFD27F'], rnd, 4);
}

function paintCoral(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, CORAL, rnd);
  // pores
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rnd() * 15), y = Math.floor(rnd() * 15);
    dot(ctx, ox, x, y, '#8f2a2a');
    if (rnd() < 0.5) dot(ctx, ox, x + 1, y, '#ffb0a8');
  }
  // branch tips
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(rnd() * 14), y = Math.floor(rnd() * 14);
    box(ctx, ox, x, y, 1, 3, '#ffb0a8');
    box(ctx, ox, x + 1, y, 2, 1, '#f07a72');
  }
  speckle(ctx, ox, ['#ffb0a8', '#b03333'], rnd, 6);
}

function paintLeaves(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, ['#2f6b2c', '#3a7d33'], rnd);
  // leaf clumps: each a small block with a darker midrib and a lit edge, so the
  // canopy reads as leaves at 768 px instead of a dark green cube
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rnd() * 12), y = Math.floor(rnd() * 12);
    const w = 2 + Math.floor(rnd() * 3), h = 1 + Math.floor(rnd() * 2);
    const lit = LEAF[Math.floor(rnd() * LEAF.length)];
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++)
        dot(ctx, ox, x + dx, y + dy, rnd() < 0.85 ? lit : LEAF[Math.floor(rnd() * LEAF.length)]);
    for (let dx = 0; dx < w; dx++) dot(ctx, ox, x + dx, y + 1, '#2b5f27');
    dot(ctx, ox, x + w, y, LEAF_TIP[Math.floor(rnd() * LEAF_TIP.length)]);
  }
  speckle(ctx, ox, ['#8FCB55', '#2b5f27'], rnd, 12);
  // golden tips where the low sun catches the top of the canopy
  for (let i = 0; i < 7; i++) dot(ctx, ox, Math.floor(rnd() * 16), Math.floor(rnd() * 3), LEAF_TIP[Math.floor(rnd() * LEAF_TIP.length)]);
}

function paintFloatMoss(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, FLOAT, rnd);
  const cx = 8, cy = 8;
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const d = Math.hypot(x - cx, y - cy) / 9;
      if (d > 0.75 && rnd() < 0.6) dot(ctx, ox, x, y, '#4fc9a8');
      if (rnd() < 0.08) dot(ctx, ox, x, y, '#ffffff');
    }
  for (let i = 0; i < 4; i++) {
    const a = rnd() * 6.28, r = 1 + rnd() * 4;
    dot(ctx, ox, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), '#ffffff');
  }
}

function paintCrate(ctx, ox, top, rnd) {
  noiseFill(ctx, ox, CRATE, rnd);
  // three planks
  for (let i = 0; i < 3; i++) {
    const y = 1 + i * 5;
    box(ctx, ox, 1, y, 14, 4, i % 2 ? '#d9a441' : '#c08a2e');
    for (let x = 2; x < 15; x++) if (rnd() < 0.3) dot(ctx, ox, x, y + Math.floor(rnd() * 4), '#8a5c14');
  }
  // brass band + nails
  box(ctx, ox, 0, 7, TILE, 2, '#b8860b');
  box(ctx, ox, 0, 7, TILE, 1, '#e8be4e');
  for (const x of [1, 5, 10, 14]) dot(ctx, ox, x, 8, '#5a3c00');
  box(ctx, ox, 0, 0, TILE, 1, '#5a3c00');
  box(ctx, ox, 0, 15, TILE, 1, '#5a3c00');
  if (top) box(ctx, ox, 6, 4, 4, 8, 'rgba(90,60,0,0.5)');
}

const PAINTERS = {
  [BLOCK.BASALT]: paintBasalt,
  [BLOCK.STONE]: paintStone,
  [BLOCK.DRIFTWOOD]: paintWood,
  [BLOCK.MOSS]: paintMoss,
  [BLOCK.SAND]: paintSand,
  [BLOCK.BRASS]: paintBrass,
  [BLOCK.LANTERN]: paintLantern,
  [BLOCK.CORAL]: paintCoral,
  [BLOCK.LEAVES]: paintLeaves,
  [BLOCK.FLOAT_MOSS]: paintFloatMoss,
  [BLOCK.CRATE]: paintCrate,
};

// which tile pixels also light up
const EMISSIVE_TILE = {
  [BLOCK.LANTERN]: 1.0,
  [BLOCK.FLOAT_MOSS]: 0.55,
  [BLOCK.BRASS]: 0.10,
  [BLOCK.CRATE]: 0.06,
};

export function buildBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILES * TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = TILES * TILE;
  emCanvas.height = TILE;
  const ectx = emCanvas.getContext('2d');
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, emCanvas.width, emCanvas.height);

  for (let id = 0; id < BLOCKS_COUNT; id++) {
    const painter = PAINTERS[id];
    for (let t = 0; t < 2; t++) {
      const tile = id * 2 + t;
      const ox = tile * TILE;
      const top = t === 0;
      if (!painter || id === BLOCK.AIR) continue;
      const rnd = rngFor(id * 977 + (top ? 13 : 71));
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, 0, TILE, TILE); ctx.clip();
      painter(ctx, ox, top, rnd);
      ctx.restore();

      // soft top/bottom seam only: side seams turn stacked faces into stripes
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(ox, 0, TILE, 1);
      ctx.fillRect(ox, TILE - 1, TILE, 1);

      const em = EMISSIVE_TILE[id] || 0;
      if (em > 0) {
        ectx.globalAlpha = em;
        ectx.drawImage(canvas, ox, 0, TILE, TILE, ox, 0, TILE, TILE);
        ectx.globalAlpha = 1;
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapNearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const emTex = new THREE.CanvasTexture(emCanvas);
  emTex.magFilter = THREE.NearestFilter;
  emTex.minFilter = THREE.NearestMipmapNearestFilter;
  emTex.colorSpace = THREE.SRGBColorSpace;
  return { tex, emTex, canvas };
}

export { BLOCKS as BLOCK_INFO };
