// Dive & tide: creature dives on a tightening schedule; sea rises, blocks drown; drift torque between dives.
export function createDiveTide(cfg) {
  cfg = cfg || {};
  const BASE_INTERVAL = cfg.diveBase || 120;
  const DEC = cfg.diveDec || 15;
  const MIN_INTERVAL = cfg.diveMin || 60;
  const driftMult = (cfg.driftMult != null) ? cfg.driftMult : 1;
  function intervalFor(n) { return Math.max(MIN_INTERVAL, BASE_INTERVAL - DEC * (n - 1)); }

  let elapsed = 0;
  let dives = 0;
  let seaLevel = -2;
  let seaStart = -2;
  let seaEnd = -2;
  let diving = false;
  let diveTimer = 0;
  let nextDiveTime = intervalFor(1);
  let currentInterval = intervalFor(1);
  let hornPlayed = false;
  let hornJustFired = false;
  let warning = false;

  let driftX = 0, driftZ = 0;
  let driftTargetX = 0, driftTargetZ = 0;
  let driftTimer = 2;

  return {
    get seaLevel() { return seaLevel; },
    get dives() { return dives; },
    get diving() { return diving; },
    get elapsed() { return elapsed; },
    get nextDiveInterval() { return currentInterval; },
    update(dt) {
      elapsed += dt;
      hornJustFired = false;

      if (!diving && elapsed >= nextDiveTime - 10) {
        warning = true;
        if (!hornPlayed) {
          hornPlayed = true;
          hornJustFired = true;
        }
      } else if (!diving) {
        warning = false;
      }

      if (!diving && elapsed >= nextDiveTime) {
        diving = true;
        diveTimer = 0;
        hornPlayed = false;
        warning = false;
        dives++;
        seaStart = seaLevel;
        seaEnd = seaLevel + 2;
        currentInterval = intervalFor(dives + 1);
        nextDiveTime = elapsed + currentInterval;
      }

      if (diving) {
        diveTimer += dt;
        const progress = Math.min(1, diveTimer / 4);
        seaLevel = seaStart + (seaEnd - seaStart) * progress;
        if (progress >= 1) {
          diving = false;
          seaLevel = seaEnd;
        }
      }

      if (!diving) {
        driftTimer -= dt;
        if (driftTimer <= 0) {
          driftTimer = 2 + Math.random() * 3;
          const mag = (0.015 + dives * 0.012) * driftMult;
          driftTargetX = (Math.random() * 2 - 1) * mag;
          driftTargetZ = (Math.random() * 2 - 1) * mag;
        }
        driftX += (driftTargetX - driftX) * dt * 0.6;
        driftZ += (driftTargetZ - driftZ) * dt * 0.6;
      }

      const bannerCountdown = (!diving && warning) ? Math.max(0, nextDiveTime - elapsed) : 0;

      return {
        elapsed, dives, seaLevel, diving, diveTimer,
        horn: hornJustFired,
        warning,
        bannerText: warning ? 'DIVE IN 10' : null,
        bannerCountdown,
        driftX, driftZ,
        nextDiveTime,
      };
    },
    forceDive() {
      if (!diving) {
        elapsed = nextDiveTime;
      }
    },
    reset() {
      elapsed = 0; dives = 0; seaLevel = -2; seaStart = -2; seaEnd = -2;
      diving = false; diveTimer = 0;       nextDiveTime = intervalFor(1);
      currentInterval = intervalFor(1);
      hornPlayed = false; hornJustFired = false; warning = false;
      driftX = 0; driftZ = 0; driftTargetX = 0; driftTargetZ = 0; driftTimer = 2;
    },
  };
}