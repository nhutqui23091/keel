// HUD aggregator: cover layout, one panel per module.
import { createVoyagePanel } from './voyage-panel.js';
import { createListGauge } from './list-gauge.js';
import { createGiantPanel } from './giant-panel.js';
import { createScorePanel } from './score-panel.js';
import { createBalanceBoard } from './balance-board.js';
import { createHintPill } from './hint-pill.js';
import { createEventBanner } from './event-banner.js';

export function createHud() {
  const root = document.createElement('div');
  root.id = 'keel-hud';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;';
  document.body.appendChild(root);

  const voyage = createVoyagePanel();
  const list = createListGauge();
  const giant = createGiantPanel();
  const score = createScorePanel();
  const board = createBalanceBoard();
  const hint = createHintPill();
  const banner = createEventBanner();

  for (const p of [voyage, list, giant, score, board]) root.appendChild(p.el);
  root.appendChild(hint.el);
  // banner is body-level already

  // responsive scale
  function rescale() {
    const s = Math.min(1, window.innerWidth / 1280, window.innerHeight / 720);
    const k = Math.max(0.5, s);
    root.style.transform = `scale(${k})`;
    root.style.transformOrigin = 'top left';
  }
  rescale();
  window.addEventListener('resize', rescale);

  return {
    root, voyage, list, giant, score, board, hint, banner,
    update(s = {}) {
      voyage.update({ leg: s.leg, orders: s.orders, stars: s.stars });
      list.update({ tiltDeg: s.tiltDeg });
      giant.update({ mood: s.mood, moodLine: s.moodLine, diveIn: s.diveCountdown, diveInterval: s.nextDiveInterval, jolt: s.jolt });
      score.update({ score: s.score, best: s.best, multiplier: s.multiplier });
      board.update({ tiltDeg: s.tiltDeg, port: s.port, starboard: s.starboard, comX: s.comX, comZ: s.comZ, tiltX: s.tiltX, tiltZ: s.tiltZ });
      if (s.hint) hint.show(s.hint); else hint.hide();
      if (s.banner) banner.show(s.banner.text, s.banner.sub, s.banner.seconds, s.banner.color);
    },
  };
}
export default createHud;
