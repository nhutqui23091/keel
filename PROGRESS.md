# PROGRESS

## Done
- Init anchor + LICENSE (make.fun).
- World generation: seeded symmetric island ~56x56, height 4-14, layered blocks, trees, coral, brass, lanterns; COM ~0.
- Chunk mesher: face-culled merged BufferGeometry per 16x16 chunk, canvas pixel-art atlas + emissive map, rebuild at edit + neighbors.
- Scene: ocean animated waves, fog, sky gradient, sun + hemisphere light, islandRoot group.
- Player/building: pointer-lock FPS, WASD, jump, sprint, gravity, AABB collision in island-local space, DDA raycast reach 6, target outline, crosshair, hold-to-mine with hardness progress, placing on hit face, hotbar 1-8 + wheel with icons/counts/weight, water swim, respawn on sea fall with 20% inventory loss.
- Keel balance twist: cached COM (dirty-flag), spring-smoothed tilt around keel point, HUD gauge green/yellow/red.
- Keel consequences: player weight 2, >18° creak/camera sway/shed blocks, capsize held 1.5s, ghost tilt preview.
- Game loop: dive schedule (120s then -15s min60), horn/banner, sea rise 2/4s, drowned blocks, creature drift, golden beam goal, score + popups + best, states, R restart.
- Check script (verify.js) reports 0 errors/warnings; FPS ~56 in headless.

## Broken
- None known after playtest fixes; real-browser feel not fully tuned.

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
- Tutorial 4 hints, pause with resume/restart, CAPSIZED/SPIRE LIT stats.
- HUD: round keel dial, dive timer+sea level, score, hotbar, height meter with goal line.

## Next
- Screenshots (3-4 real renders), main.ts hand-in, final verification.