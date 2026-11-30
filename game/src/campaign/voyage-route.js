// Voyage route: 8 legs. Each dive advances one leg.
export const LEGS = [
  { id: 0, name: 'SHALLOWS', seaRise: 2, drift: 0.6, targetHeight: 24 },
  { id: 1, name: 'KELP SHELF', seaRise: 2, drift: 0.8, targetHeight: 26 },
  { id: 2, name: 'BRASS REEF', seaRise: 2, drift: 1.0, targetHeight: 28 },
  { id: 3, name: 'STORM GATE', seaRise: 2, drift: 1.4, targetHeight: 30 },
  { id: 4, name: 'BONE ATOLL', seaRise: 2, drift: 1.2, targetHeight: 32 },
  { id: 5, name: 'FOG BANK', seaRise: 2, drift: 1.0, targetHeight: 34 },
  { id: 6, name: 'WHALE ROAD', seaRise: 2, drift: 1.3, targetHeight: 36 },
  { id: 7, name: 'THE ABYSS', seaRise: 2, drift: 1.6, targetHeight: 38 },
];
export function legForDive(n) { return LEGS[Math.min(LEGS.length - 1, Math.max(0, n))]; }
export function legName(i) { return (LEGS[i] && LEGS[i].name) || 'THE ABYSS'; }
export default { LEGS, legForDive, legName };
"