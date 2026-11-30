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
  LEAVES: 9,
  FLOAT_MOSS: 10,
  CRATE: 11,
};

// BLOCKS table: id, name, weight, hardness, colors (palette for the atlas), emissive.
export const BLOCKS = {
  [BLOCK.AIR]: { id: 0, name: 'air', weight: 0, hardness: 0, colors: [], emissive: 0 },
  [BLOCK.BASALT]: { id: 1, name: 'basalt', weight: 5, hardness: 4, colors: [0x2a2a32, 0x34343c, 0x1f1f26], emissive: 0 },
  [BLOCK.STONE]: { id: 2, name: 'stone', weight: 3, hardness: 3, colors: [0x7a7670, 0x8a8680, 0x6a6660], emissive: 0 },
  [BLOCK.DRIFTWOOD]: { id: 3, name: 'driftwood', weight: 2, hardness: 2, colors: [0x7a5230, 0x8b6240, 0x6a4220], emissive: 0 },
  [BLOCK.MOSS]: { id: 4, name: 'moss', weight: 1, hardness: 1, colors: [0x6a4a2a, 0x7a5a3a, 0x5a3a1a], emissive: 0 },
  [BLOCK.SAND]: { id: 5, name: 'sand', weight: 1, hardness: 1, colors: [0xd8c088, 0xe0c890, 0xc8b078], emissive: 0 },
  [BLOCK.BRASS]: { id: 6, name: 'brass', weight: 4, hardness: 4, colors: [0xb8860b, 0xd4a017, 0x9a7308], emissive: 0 },
  [BLOCK.LANTERN]: { id: 7, name: 'lantern', weight: 0, hardness: 2, colors: [0xffd27f, 0xffaa33, 0xffe0a0], emissive: 0xffaa33 },
  [BLOCK.CORAL]: { id: 8, name: 'coral', weight: 1, hardness: 1, colors: [0xff6b6b, 0xff8a8a, 0xe05555], emissive: 0 },
  [BLOCK.LEAVES]: { id: 9, name: 'leaves', weight: 1, hardness: 1, colors: [0x2f8f6f, 0x3fa07f, 0x247055], emissive: 0 },
  // negative weight: lifts the side it is placed on
  [BLOCK.FLOAT_MOSS]: { id: 10, name: 'float-moss', weight: -1, hardness: 1, colors: [0x9ffee0, 0x6fe8c0, 0xc8fff0], emissive: 0x66ffd0 },
  // salvage crate: washing up on the rim, cracked open for rare blocks
  [BLOCK.CRATE]: { id: 11, name: 'crate', weight: 0, hardness: 2, colors: [0xd9a441, 0xb8862b, 0xf0c96a], emissive: 0xffaa33 },
};

export function isSolid(type) { return type !== BLOCK.AIR && !!BLOCKS[type]; }
export function weightOf(type) { return BLOCKS[type]?.weight ?? 0; }
export function hardnessOf(type) { return BLOCKS[type]?.hardness ?? 0; }
export function colorsOf(type) { return BLOCKS[type]?.colors ?? []; }
export function emissiveOf(type) { return BLOCKS[type]?.emissive ?? 0; }