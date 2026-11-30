// HUD aggregator: a fixed 1280x720 stage scaled to fit, one panel per module.
import { createVoyagePanel } from './voyage-panel.js';
import { createListGauge } from './list-gauge.js';
import { createGiantPanel } from './giant-panel.js';
import { createScorePanel } from './score-panel.js';
import { createBalanceBoard } from './balance-board.js';
import { createHintPill } from './hint-pill.js';
import { createEventBanner } from './event-banner.js';

export const STAGE_W = 1280;
export const STAGE_H = 720;

export function createHud() {
  const root = document.createElement('div');
  root.id = 'keel-hud';
  root.style.cssText = `position:fixed;left:0;top:0;width:${STAGE_W}px;height:${STAGE_H}px;pointer-events:none;z-index:6;transform-origin:top left;font-family:var(--font);`;
  document.body.appendChild(root);

  const voyage = createVoyagePanel();
  const list = createListGauge();
  const giant = createGiantPanel();
  const score = createScorePanel();
  const board = createBalanceBoard();
  const hint = createHintPill();
  const banner = createEventBanner(root);

  for (const p of [voyage, list, giant, score, board]) root.appendChild(p.el);
  hint.el.style.position = 'absolute';
  root.appendChild(hint.el);

  function rescale() {
    const k = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    root.style.transform = `scale(${k})`;
    root.style.left = Math.max(0, (window.innerWidth - STAGE_W * k) / 2) + 'px';
    root.style.top = Math.max(0, (window.innerHeight - STAGE_H * k) / 2) + 'px';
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
