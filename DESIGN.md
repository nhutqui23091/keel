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

## Art Bible
THE BAR (entries ranked ~30 that we must beat on every axis): (1) a floating-islands heat game: a store-page title with a two-tone logo, a pitch paragraph, three rule cards with icons, stat cards, a big call-to-action and keycap chips; in game, dark glass panels with small letter-spaced labels and big amber numbers (objectives 5/8, score, a compass to the nearest goal, a temperature meter, a wind timer, camera mode), an icon hotbar with names and counts, a tooltip with a live number on the targeted block, a third-person avatar, a golden-hour sky. (2) a cube-planet game: gravity to the nearest face, chips for beacons 3/6, a meteor timer, hearts, the current face. (3) a lava-tide islands game: a glowing island, one sentence that teaches the twist, a tide timer panel, a graded end screen. KEEL must show more live systems, a clearer twist, a richer world and a more premium UI than all three.
PALETTE: sky #2B1E4A → #D9668B → #FF9E5E; sea #0E3B4F / #1F7A84 / #4FD1C5; brass #FFC857; panels rgba(9,14,22,0.80) with a 1px rgba(255,255,255,0.12) border, radius 12px, blur(6px); text #F2F5F8, labels #8FA3B8; good #5BE39B, warn #FFB347, danger #FF5A5F.
TYPE: "Segoe UI Variable Display","Segoe UI",system-ui; labels 13px weight 700 uppercase letter-spacing .14em; values 30-44px weight 800 tabular-nums; banners 44-56px weight 900 with a 3px dark outline. Icons are inline SVG drawn by us, never emoji.
COVER LAYOUT (1280x720): top-left VOYAGE panel (x20 y20 w300); top-centre LIST gauge (w200); top-right THE GIANT panel (x960 y20 w300); bottom-left SCORE (x20 y560); bottom-right BALANCE BOARD (x1040 y470 w220); bottom-centre hotbar (y640); hint pill above the hotbar; event banner at y190; the island in the middle, clearly visible.
CHECKLIST, which every screenshot must pass at 768x480 before it is committed: the goal and its progress are readable; the list angle and its danger are readable; the giant's mood is readable; a number caused by the last placed block is visible; the island's tilt is obvious against a level horizon; at least 8 distinct live systems are on screen; nothing overlaps; no emoji, no default fonts, no flat grey boxes.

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