// SCORE panel with the BALANCED multiplier pill and best.
export function createScorePanel() {
  const root = document.createElement('div');
  root.className = 'keel-panel';
  root.style.cssText = 'position:absolute;left:20px;bottom:20px;width:272px;';
  root.innerHTML = `
    <div class="keel-label" style="margin-bottom:2px;">SCORE</div>
    <div data-val class="keel-value amber" style="font-size:44px;">0</div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:7px;">
      <div data-mult class="keel-pill" style="background:rgba(91,227,155,0.16);border-color:rgba(91,227,155,0.5);color:#5BE39B;padding:4px 8px;font-size:11px;">BALANCED ×1</div>
      <div data-best style="font:700 10px/1 var(--font);letter-spacing:.10em;color:#8FA3B8;margin-left:auto;white-space:nowrap;">BEST \u2014</div>
    </div>`;
  const val = root.querySelector('[data-val]');
  const mult = root.querySelector('[data-mult]');
  const best = root.querySelector('[data-best]');
  let lastScore = -1, lastMult = -1, lastBest = -1;

  return {
    el: root,
    // best is null until a run has been recorded: it reads as a dash, never a zero
    update({ score = 0, best: bestVal = null, multiplier = 1, balancedTime = 0 } = {}) {
      const s = Math.floor(score);
      if (s !== lastScore) { lastScore = s; val.textContent = s.toLocaleString('en-US'); }
      if (multiplier !== lastMult) {
        lastMult = multiplier;
        mult.textContent = `BALANCED ×${multiplier}`;
        const strong = multiplier >= 3;
        mult.style.background = strong ? 'rgba(91,227,155,0.22)' : 'rgba(255,255,255,0.08)';
        mult.style.borderColor = strong ? 'rgba(91,227,155,0.65)' : 'rgba(255,255,255,0.12)';
        mult.style.color = multiplier > 1 ? '#5BE39B' : '#8FA3B8';
      }
      if (bestVal !== lastBest) {
        lastBest = bestVal;
        best.textContent = 'BEST ' + (bestVal == null ? '\u2014' : Math.floor(bestVal).toLocaleString('en-US'));
      }
    },
  };
}
export default createScorePanel;
