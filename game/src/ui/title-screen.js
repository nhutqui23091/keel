// Store-page title screen: copy on the left, a framed live hero of the island
// and the giant on the right, with the stats in one compact row under the hero.
export function createTitleScreen() {
  const root = document.createElement('div');
  root.id = 'keel-title';
  root.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:12;overflow:hidden;font-family:var(--font);pointer-events:none;background:linear-gradient(100deg,rgba(16,12,30,0.985) 0%,rgba(18,13,32,0.97) 34%,rgba(20,14,34,0.72) 47%,rgba(22,15,36,0.22) 58%,rgba(22,15,36,0) 70%);';
  root.innerHTML = `
  <div data-stage style="display:grid;grid-template-columns:minmax(0,1.02fr) minmax(0,1.16fr);gap:28px;width:1220px;align-items:center;transform-origin:center center;">
    <div style="pointer-events:auto;padding-left:6px;">
      <div style="font:700 12px/1 var(--font);letter-spacing:.22em;color:#FFC857;text-transform:uppercase;margin-bottom:10px;">A LIVING-ISLAND BUILDER</div>
      <h1 style="font:900 104px/0.82 var(--font);letter-spacing:-3px;margin:0;text-shadow:0 8px 30px rgba(0,0,0,.45);">
        <span style="color:#F2F5F8;">KEE</span><span style="color:#FFC857;">L</span>
      </h1>
      <p style="font:600 18px/1.45 var(--font);color:#EAF0F5;margin:14px 0 18px;max-width:470px;">You build on the back of a sleeping sea giant. Every block weighs on it. Lean too far and it rolls.</p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:18px;">
        <div class="keel-panel" style="padding:10px 11px;">
          <div style="display:flex;gap:7px;align-items:center;"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FFC857" stroke-width="2"><rect x="3" y="13" width="18" height="6" rx="1"/><path d="M6 13V9h12v4"/></svg><span style="font:700 10px/1 var(--font);letter-spacing:.13em;color:#FFC857;">WEIGHT</span></div>
          <div style="font:600 11px/1.3 var(--font);color:#93A6B9;margin-top:5px;">Every block has a weight in tons.</div>
        </div>
        <div class="keel-panel" style="padding:10px 11px;">
          <div style="display:flex;gap:7px;align-items:center;"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FFB347" stroke-width="2"><path d="M4 20 L12 4 L20 20"/><line x1="8" y1="14" x2="16" y2="14"/></svg><span style="font:700 10px/1 var(--font);letter-spacing:.13em;color:#FFB347;">LIST</span></div>
          <div style="font:600 11px/1.3 var(--font);color:#93A6B9;margin-top:5px;">Weight off centre tips it. 35° capsizes.</div>
        </div>
        <div class="keel-panel" style="padding:10px 11px;">
          <div style="display:flex;gap:7px;align-items:center;"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4FD1C5" stroke-width="2"><path d="M4 6 Q12 14 20 6"/><path d="M4 18 Q12 10 20 18"/></svg><span style="font:700 10px/1 var(--font);letter-spacing:.13em;color:#4FD1C5;">THE DIVE</span></div>
          <div style="font:600 11px/1.3 var(--font);color:#93A6B9;margin-top:5px;">Every two minutes the sea rises.</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:13px;flex-wrap:wrap;">
        <div data-diff="calm" style="padding:7px 14px;border-radius:999px;border:2px solid rgba(255,255,255,0.35);background:rgba(0,0,0,0.35);color:#fff;font:800 12px var(--font);cursor:pointer;">Calm Waters</div>
        <div data-diff="open" style="padding:7px 14px;border-radius:999px;border:2px solid #FFC857;background:#FFC857;color:#1a1a1a;font:800 12px var(--font);cursor:pointer;">Open Sea</div>
        <div data-diff="storm" style="padding:7px 14px;border-radius:999px;border:2px solid rgba(255,255,255,0.35);background:rgba(0,0,0,0.35);color:#fff;font:800 12px var(--font);cursor:pointer;">Storm</div>
      </div>
      <div style="display:flex;gap:7px;margin-bottom:16px;flex-wrap:wrap;">
        <span class="keel-keycap">WASD</span><span class="keel-keycap">SPACE</span><span class="keel-keycap">LMB</span><span class="keel-keycap">RMB</span><span class="keel-keycap">TAB</span><span class="keel-keycap">ESC</span>
      </div>
      <button data-enter style="font:900 20px/1 var(--font);padding:14px 30px;border-radius:13px;background:#FFC857;color:#1a1a1a;border:none;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.35);">SET SAIL · ENTER</button>
      <div style="font:700 10px/1.4 var(--font);letter-spacing:.12em;color:#93A6B9;margin-top:14px;">8 LEGS · BUILD ORDERS · WEIGHT VIEW · DAILY SEED</div>
    </div>
    <div style="position:relative;height:596px;pointer-events:none;">
      <div style="position:absolute;inset:0;border-radius:20px;border:1px solid rgba(255,255,255,0.22);box-shadow:0 24px 70px rgba(0,0,0,0.45), inset 0 0 70px rgba(6,10,18,0.28);background:linear-gradient(to top,rgba(6,10,18,0.62) 0%,rgba(6,10,18,0.18) 18%,transparent 34%);"></div>
      <div style="position:absolute;left:16px;top:16px;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(8,13,22,0.66);border:1px solid rgba(255,255,255,0.18);backdrop-filter:blur(8px);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFC857" stroke-width="2"><path d="M2 12 Q7 6 12 12 Q17 18 22 12"/></svg>
        <span style="font:800 10px/1 var(--font);letter-spacing:.15em;color:#F2F5F8;">THE GIANT · ASLEEP BENEATH YOUR ISLAND</span>
      </div>
      <div style="position:absolute;right:14px;bottom:14px;display:flex;gap:7px;align-items:stretch;height:62px;">
        <div style="display:flex;flex-direction:column;justify-content:center;padding:0 16px;border-radius:12px;background:rgba(8,13,22,0.72);border:1px solid rgba(255,255,255,0.15);backdrop-filter:blur(9px);">
          <div style="font:700 9px/1 var(--font);letter-spacing:.15em;color:#93A6B9;">DAILY SEED</div>
          <div style="font:900 19px/1.1 var(--font);color:#FFC857;font-variant-numeric:tabular-nums;margin-top:3px;" data-seed>20261130</div>
        </div>
        <div style="display:flex;flex-direction:column;justify-content:center;padding:0 16px;border-radius:12px;background:rgba(8,13,22,0.72);border:1px solid rgba(255,255,255,0.15);backdrop-filter:blur(9px);">
          <div style="font:700 9px/1 var(--font);letter-spacing:.15em;color:#93A6B9;">LEGS</div>
          <div style="font:900 19px/1.1 var(--font);color:#F2F5F8;font-variant-numeric:tabular-nums;margin-top:3px;">8</div>
        </div>
        <div style="display:flex;flex-direction:column;justify-content:center;padding:0 16px;border-radius:12px;background:rgba(8,13,22,0.72);border:1px solid rgba(255,255,255,0.15);backdrop-filter:blur(9px);">
          <div style="font:700 9px/1 var(--font);letter-spacing:.15em;color:#93A6B9;">BEST</div>
          <div style="font:900 19px/1.1 var(--font);color:#F2F5F8;font-variant-numeric:tabular-nums;margin-top:3px;" data-best>\u2014</div>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(root);
  const stage = root.querySelector('[data-stage]');
  function rescale() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = `scale(${k})`;
  }
  rescale();
  window.addEventListener('resize', rescale);
  return {
    el: root,
    show({ seed, best, difficulty } = {}) {
      rescale();
      if (seed != null) root.querySelector('[data-seed]').textContent = seed;
      if (best != null) root.querySelector('[data-best]').textContent = Number(best).toLocaleString('en-US');
      else root.querySelector('[data-best]').textContent = '\u2014';
      root.style.display = 'flex';
    },
    hide() { root.style.display = 'none'; },
  };
}
export default createTitleScreen;
