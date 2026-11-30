// Build orders: three per leg from a pool, each with progress, reward and stars.
import { LEGS } from './voyage-route.js';

const TYPES = ['SPIRE', 'CRATES', 'LIST', 'MOSS', 'LANTERN'];

function pool(legIdx) {
  const leg = LEGS[legIdx] || LEGS[0];
  const spireTo = 18 + legIdx * 3;
  return [
    { type: 'SPIRE', text: `Raise the spire to ${spireTo}`, target: spireTo, reward: 150 },
    { type: 'CRATES', text: 'Haul 3 brass crates', target: 3, reward: 100 },
    { type: 'LIST', text: 'Keep the list under 18° through a dive', target: 18, reward: 100 },
    { type: 'MOSS', text: 'Put float-moss on the low side', target: 2, reward: 50 },
    { type: 'LANTERN', text: 'Light a lantern in the beam', target: 1, reward: 150 },
  ];
}

export function createBuildOrders(startLeg = 0) {
  let leg = startLeg;
  let orders = [];
  function roll(l) {
    const p = pool(l);
    // keep a stable rotation so each leg differs but two orders are familiar
    const a = p[(l * 2) % p.length];
    const b = p[(l * 2 + 1) % p.length];
    const c = p[(l * 2 + 3) % p.length];
    orders = [a, b, c].map((o, i) => ({ ...o, done: false, index: i, stars: 0 }));
  }
  roll(leg);
  return {
    get leg() { return leg; },
    get orders() { return orders; },
    setLeg(l) { leg = Math.min(LEGS.length - 1, Math.max(0, l)); roll(leg); },
    complete(index) {
      const o = orders[index];
      if (!o || o.done) return 0;
      o.done = true;
      return o.reward;
    },
    // auto-tick from live state; returns rewards earned this call
    tick({ maxHeight = 0, crates = 0, moss = 0, lanternLit = false, listHeld = false }) {
      let earned = 0;
      for (const o of orders) {
        if (o.done) continue;
        let ok = false;
        if (o.type === 'SPIRE') ok = maxHeight >= o.target;
        else if (o.type === 'CRATES') ok = crates >= o.target;
        else if (o.type === 'MOSS') ok = moss >= o.target;
        else if (o.type === 'LANTERN') ok = !!lanternLit;
        else if (o.type === 'LIST') ok = !!listHeld;
        if (ok) { o.done = true; earned += o.reward; }
      }
      return earned;
    },
    starsEarned() {
      const n = orders.filter(o => o.done).length;
      return n >= 3 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0;
    },
  };
}
export default createBuildOrders;
