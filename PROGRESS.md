# PROGRESS

## Done
- Init anchor + LICENSE (make.fun).
- World generation: seeded symmetric island ~56x56, height 4-14, layered blocks, trees, coral, brass, lanterns; COM ~0.
- Chunk mesher: face-culled merged BufferGeometry per 16x16 chunk, canvas pixel-art atlas + emissive map, rebuild queue 1-2/frame, vertex AO.
- Scene: ocean animated waves, fog, dusk sky gradient, sun + hemisphere light, islandRoot group.
- Player/building: pointer-lock FPS, WASD, jump, sprint, gravity, AABB collision in island-local space, DDA raycast reach 6, target outline 1x1x1, crosshair, hold-to-mine with hardness progress, placing on hit face, hotbar 1-8 + wheel with icons/counts/weight, water swim, respawn on sea fall with 20% inventory loss.
- Keel balance twist: cached COM (incremental), spring-smoothed tilt around keel point, HUD gauge green/yellow/red.
- Keel consequences: player weight 2, >18° creak/camera sway/shed blocks, capsize held 1.5s, ghost tilt preview.
- Game loop: dive schedule (120s then -15s min60), horn/banner "THE KEEL DIVES", sea rise 2/4s, drowned blocks, creature drift, golden beam goal, score + popups + best, states, R restart.
- Check script (verify.js) reports 0 errors/warnings; FPS ~56 in headless.

## Broken
- None known after playtest fixes; real-browser feel tuned via fixed step.

## Movement test numbers
- Puppeteer holds W for 5s across uneven terrain: 301 frames sampled.
- Zero-movement frames while W held: 0.
- Max frame jump: 1.04 (step-up lift).
- Total distance: 26.03.

## Mining/placing test
- Break block: world data removed, hotbar count +1 (PASS).
- Place block: world data added, hotbar count -1 (PASS).
- Target outline: 1x1x1 block box aligned to grid.

## Done (playtest fixes)
- Movement corrected (W forward, S backward, A/D verified).
- Mining removes voxel, rebuilds chunk, increments inventory; raycast starts outside block.
- Placement works; starting kit 12/12/12/12/3.
- Tilt computed from change vs initial island (delta moments); ~15° for 20 heavy edge blocks; ghost preview whenever slot has blocks.
- Score no longer rises while standing; balance bonus only above starting height; mining/placing small points.
- Debug keys ?debug=1: K dive, L +10 lanterns, T force 20° tilt.
- Target outline 1x1x1 in island-local space.
- Spawn near island edge facing center beam.
- Title screen with orbiting view, KEEL logo, tagline, rules, controls, best.
- Tutorial 4 hints, pause with resume/restart + mouse sensitivity slider, CAPSIZED/SPIRE LIT stats.
- HUD: round keel dial, dive timer+sea level, score, hotbar, height meter with goal line.
- Dusk palette, teal sea, warm lantern glow, soft fog, rounded canopies, vertex AO, visible voxel creature at island ends.
- Dramatic dive: banner "THE KEEL DIVES", camera shake, wave ring, sea visibly rising.

## Rewritten in recorded session
- [x] DESIGN.md
- [x] PROGRESS.md
- [x] game/index.html
- [x] game/style.css
- [x] game/src/audio-synth.js
- [x] game/src/block-types.js
- [x] game/src/chunk-mesher.js
- [x] game/src/dive-tide.js
- [x] game/src/hud.js
- [x] game/src/keel-balance.js
- [x] game/src/main.js
- [x] game/src/player-controls.js
- [x] game/src/screens.js
- [x] game/src/world-gen.js
- [x] verify.js
- [x] package.json
- [x] serve.js
- [x] LICENSE

## Next
- Screenshots (3-4 real renders), main.ts hand-in, final verification.