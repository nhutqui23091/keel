// Giant mood ladder driven by list angle, rim weight and dives.
export const MOODS = [
  { id: 'DOZING', label: 'DOZING', min: 0, max: 8, color: '#5BE39B', line: 'Barely awake. The keel sits level.' },
  { id: 'STIRRING', label: 'STIRRING', min: 8, max: 15, color: '#FFC857', line: 'One eye open. Drift picks up.' },
  { id: 'RESTLESS', label: 'RESTLESS', min: 15, max: 22, color: '#FFB347', line: 'Drift x1.5, low groans.' },
  { id: 'BUCKING', label: 'BUCKING', min: 22, max: 999, color: '#FF5A5F', line: 'Jolts every few seconds, sheds blocks.' },
  { id: 'DIVING', label: 'DIVING', min: -1, max: -1, color: '#4FD1C5', line: 'Under the tide. Hold on.' },
];

export function createCreatureMood() {
  let current = 'DOZING';
  let joltTimer = 0;
  let moodTime = 0;
  function moodFor(tiltDeg, diving) {
    if (diving) return 'DIVING';
    if (tiltDeg > 22) return 'BUCKING';
    if (tiltDeg >= 15) return 'RESTLESS';
    if (tiltDeg >= 8) return 'STIRRING';
    return 'DOZING';
  }
  return {
    get mood() { return current; },
    get joltTimer() { return joltTimer; },
    get info() { return MOODS.find(m => m.id === current) || MOODS[0]; },
    update(dt, { tiltDeg, diving }) {
      const next = moodFor(tiltDeg, diving);
      if (next !== current) { current = next; moodTime = 0; }
      moodTime += dt;
      let jolt = false;
      if (current === 'BUCKING') {
        joltTimer += dt;
        if (joltTimer >= 3.5) { joltTimer = 0; jolt = true; }
      } else {
        joltTimer = 0;
      }
      return { mood: current, jolt, driftMult: current === 'RESTLESS' ? 1.5 : current === 'BUCKING' ? 1.8 : 1, moodTime };
    },
  };
}
export default createCreatureMood;
