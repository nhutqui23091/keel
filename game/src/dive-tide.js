// Dive & tide: every 90s the creature dives, sea level rises 2 blocks. Tracks time and sea level.
export function createDiveTide() {
  const DIVE_INTERVAL = 90; // seconds
  const MAX_DIVES = 4;
  let elapsed = 0;
  let dives = 0;
  let seaLevel = -2;
  let diving = false;
  let diveTimer = 0;
  return {
    update(dt) {
      elapsed += dt;
      if (!diving && elapsed >= (dives + 1) * DIVE_INTERVAL) {
        diving = true; diveTimer = 0;
      }
      if (diving) {
        diveTimer += dt;
        if (diveTimer > 4) { diving = false; dives++; seaLevel += 2; }
      }
      return { elapsed, dives, seaLevel, diving, diveTimer };
    },
    reset() { elapsed = 0; dives = 0; seaLevel = -2; diving = false; diveTimer = 0; },
  };
}