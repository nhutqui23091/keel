# KEEL - Design

## Concept
A voxel island rides on the back of a giant sea creature. Every block has a weight
(basalt 5, stone 3, wood 2, moss 1, lantern 0). The island's center of mass on the
XZ plane decides its TILT: the heavier side sinks. Tilt > 15° triggers warnings,
creaking and loose top blocks on the low edge falling into the sea. Tilt > 25°
capsizes = game over. Every 90s the creature DIVES: sea level rises 2 blocks,
flooding low ground. Goal: build a Lantern Spire up to the golden height marker
before the 4th dive while keeping balance. Score = max height × balance bonus
(higher when tilt stays near 0). Twist: a good build is about counterweights and
symmetry, not size.

## Controls
- Mouse drag: orbit camera. Wheel: zoom.
- WASD: move player. Left click: break block. Right click: place block.
- Space: jump. Shift: sprint. E: open build menu.
- Esc: pause. R: restart.

## Rules
- Center of mass computed over all solid blocks on the XZ plane.
- Tilt = smoothed angle derived from COM offset; whole island group rotates around center.
- No rigid-body engine.
- Capsize at 25°. Warning at 15°.
- Dive every 90s, sea +2 blocks, 4 dives total.
- Goal height marker before 4th dive.

## Status
- World generation and chunked mesher implemented; ocean, sky, sun/hemi, islandRoot group in place.
- Movement fixed step, local-space physics, sliding collision, auto step-up.
- Dusk palette, vertex AO, sea creature visible at island ends.
- Dramatic dive banner, camera shake, wave ring.

## File plan
- game/index.html, game/style.css
- game/vendor/three.module.js (vendored Three.js)
- game/src/main.js (scene + loop)
- game/src/world-gen.js (island generation)
- game/src/chunk-mesher.js (block meshing)
- game/src/block-types.js (block defs + weights)
- game/src/player-controls.js (camera/player)
- game/src/keel-balance.js (computeCenterOfMass, updateTilt, checkCapsize)
- game/src/dive-tide.js (dive schedule)
- game/src/hud.js (HUD)
- game/src/audio-synth.js (WebAudio)
- game/src/screens.js (title/gameover)