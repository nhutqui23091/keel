# PROGRESS

## Done
- Init anchor + LICENSE (make.fun).
- World generation: seeded symmetric island ~56x56, height 4-14, layered blocks, trees, coral, brass, lanterns; COM ~0.
- Chunk mesher: face-culled merged BufferGeometry per 16x16 chunk, canvas pixel-art atlas + emissive map, rebuild at edit + neighbors.
- Scene: ocean animated waves, fog, sky gradient, sun + hemisphere light, islandRoot group.
- Check script (verify.js) reports 0 errors/warnings; FPS ~56 in headless.

## Broken
- None known for world task.

## Next
- Player and building: pointer-lock FPS, movement, collision, raycast, mining/placing, hotbar, water/swim/respawn.