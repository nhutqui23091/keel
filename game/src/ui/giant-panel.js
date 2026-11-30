// THE GIANT: SVG eye portrait, mood ladder, dive countdown.
import { MOODS } from '../creature/creature-mood.js';

const LADDER = MOODS.filter((m) => m.id !== 'DIVING');

export function createGiantPanel() {
  const root = document.createElement('div');
  root.className = 'keel-panel';
  root.style.cssText = 'position:absolute;right:20px;top:20px;width:300px;';
  root.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;">
      <svg width="54" height="54" viewBox="0 0 54 54" style="flex:0 0 54px;">
        <defs>
          <radialGradient id="giantEye" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stop-color="#FFF6C8"/><stop offset="45%" stop-color="#FFC857"/><stop offset="100%" stop-color="#B8860B"/>
          </radialGradient>
        </defs>
        <path d="M4 27 Q27 8 50 27 Q27 46 4 27 Z" fill="#14231f" stroke="#4FD1C5" stroke-width="1.6"/>
        <ellipse data-pupil cx="27" cy="27" rx="9" ry="9" fill="url(#giantEye)"/>
        <ellipse data-lid cx="27" cy="27" rx="10" ry="10" fill="#14231f" style="transition:transform .12s;transform-origin:27px 27px;"/>
        <circle data-iris cx="27" cy="27" r="4.4" fill="#101418"/>
      </svg>
      <div style="flex:1;min-width:0;">
        <div class="keel-label" style="margin:0;">THE GIANT</div>
        <div data-mood style="font:900 30px/1 var(--font);color:#FFB347;letter-spacing:.02em;">DOZING</div>
      </div>
    </div>
    <div data-line style="font:600 11px/1.35 var(--font);color:#8FA3B8;margin-top:6px;min-height:15px;">Barely awake.</div>
    <div data-ladder style="display:flex;gap:4px;margin-top:8px;"></div>
    <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:baseline;">
      <div data-tlabel class="keel-label" style="margin:0;font-size:11px;">DIVES IN</div>
      <div data-timer style="font:800 17px/1 var(--font);color:#F2F5F8;font-variant-numeric:tabular-nums;">0:45</div>
    </div>
    <div data-bar class="keel-bar" style="height:5px;margin-top:5px;"><span style="width:60%;"></span></div>`;
  const moodEl = root.querySelector('[data-mood]');
  const lineEl = root.querySelector('[data-line]');
  const timerEl = root.querySelector('[data-timer]');
  const timerLabel = root.querySelector('[data-tlabel]');
  const barEl = root.querySelector('[data-bar] > span');
  const iris = root.querySelector('[data-iris]');
  const pupil = root.querySelector('[data-pupil]');
  const lid = root.querySelector('[data-lid]');
  const ladderBox = root.querySelector('[data-ladder]');
  const chips = LADDER.map((m) => {
    const c = document.createElement('div');
    c.style.cssText = 'flex:1;text-align:center;font:800 7.5px/1.1 var(--font);letter-spacing:.02em;padding:5px 1px;border-radius:5px;background:rgba(255,255,255,0.06);color:#8FA3B8;white-space:nowrap;';
    c.textContent = m.label;
    ladderBox.appendChild(c);
    return { el: c, id: m.id };
  });
  let lastMood = '';

  return {
    el: root,
    update({ mood = 'DOZING', moodLine = '', diveIn = 0, diveInterval = 120, jolt = false } = {}) {
      const info = MOODS.find((m) => m.id === mood) || MOODS[0];
      moodEl.textContent = mood;
      moodEl.style.color = info.color;
      lineEl.textContent = info.line;
      const secs = Math.max(0, Math.ceil(diveIn));
      timerEl.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      if (timerLabel) timerLabel.textContent = mood === 'DIVING' ? 'SURFACES IN' : 'DIVES IN';
      timerEl.style.color = secs <= 10 ? '#FF5A5F' : '#F2F5F8';
      barEl.style.width = Math.max(0, Math.min(100, (diveIn / (diveInterval || 120)) * 100)) + '%';
      barEl.style.background = secs <= 10 ? '#FF5A5F' : '#FFC857';
      if (mood !== lastMood) {
        lastMood = mood;
        chips.forEach((c) => {
          const on = c.id === mood;
          c.el.style.background = on ? info.color : 'rgba(255,255,255,0.06)';
          c.el.style.color = on ? '#0b0f14' : '#8FA3B8';
        });
      }
      // the eye narrows when dozing, widens when bucking
      const open = { DOZING: 0.35, STIRRING: 0.7, RESTLESS: 1, BUCKING: 1.15, DIVING: 0.2 }[mood] ?? 1;
      lid.setAttribute('ry', (10 - 8.4 * open).toFixed(2));
      lid.setAttribute('cy', (27 + (10 - (10 - 8.4 * open)) * 0.0).toFixed(1));
      iris.setAttribute('r', (4.4 * (0.8 + 0.25 * open)).toFixed(2));
      pupil.setAttribute('rx', (9 * (0.65 + 0.45 * open)).toFixed(2));
      iris.style.transform = jolt ? 'translate(1.5px,-1px)' : 'none';
    },
  };
}
export default createGiantPanel;
