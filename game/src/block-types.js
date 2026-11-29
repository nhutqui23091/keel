// Block definitions for KEEL: weights feed the island's center-of-mass / tilt system.
// Our own names only; no Minecraft names.
export const BLOCK = {
  AIR: 0,
  BASALT: 1,
  STONE: 2,
  DRIFTWOOD: 3,
  MOSS: 4,
  SAND: 5,
  BRASS: 6,
  LANTERN: 7,
  CORAL: 8,
};

// BLOCKS table: id, name, weight, hardness, colors (palette for the atlas), emissive.
export const BLOCKS = {
  [BLOCK.AIR]: { id: 0, name: 'air', weight: 0, hardness: 0, colors: [], emissive: 0 },
  [BLOCK.BASALT]: { id: 1, name: 'basalt', weight: 5, hardness: 4, colors: [0x1f1f24, 0x2a2a30, 0x3a3a40], emissive: 0 },
  [BLOCK.STONE]: { id: 2, name: 'stone', weight: 3, hardness: 3, colors: [0x6b6b70, 0x7a7a80, 0x5a5a60], emissive: 0 },
  [BLOCK.DRIFTWOOD]: { id: 3, name: 'driftwood', weight: 2, hardness: 2, colors: [0x7a5a3a, 0x8b6a4a, 0x6a4a2a], emissive: 0 },
  [BLOCK.MOSS]: { id: 4, name: 'moss', weight: 1, hardness: 1, colors: [0x3f6f3a, 0x4f7f45, 0x2f5f2a], emissive: 0 },
  [BLOCK.SAND]: { id: 5, name: 'sand', weight: 1, hardness: 1, colors: [0xc9b37a, 0xd9c38a, 0xb9a36a], emissive: 0 },
  [BLOCK.BRASS]: { id: 6, name: 'brass', weight: 4, hardness: 4, colors: [0xb8860b, 0xd4a017, 0x9a7308], emissive: 0 },
  [BLOCK.LANTERN]: { id: 7, name: 'lantern', weight: 0, hardness: 2, colors: [0xffd27f, 0xffaa33, 0xffe0a0], emissive: 0xffaa33 },
  [BLOCK.CORAL]: { id: 8, name: 'coral', weight: 1, hardness: 1, colors: [0xff6b6b, 0xff8a8a, 0xe05555], emissive: 0 },
};

export function isSolid(type) { return type !== BLOCK.AIR && !!BLOCKS[type]; }
export function weightOf(type) { return BLOCKS[type]?.weight ?? 0; }
export function hardnessOf(type) { return BLOCKS[type]?.hardness ?? 0; }
export function colorsOf(type) { return BLOCKS[type]?.colors ?? []; }
export function emissiveOf(type) { return BLOCKS[type]?.emissive ?? 0; }