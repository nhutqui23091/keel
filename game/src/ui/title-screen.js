// Store-page title screen.
export function createTitleScreen() {
  const root = document.createElement('div');
  root.id = 'keel-title';
  root.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:linear-gradient(100deg,rgba(43,30,74,0.97) 0%,rgba(43,30,74,0.95) 44%,rgba(150,58,110,0.55) 66%,rgba(255,158,94,0.16) 100%);font-family:var(--font);z-index:12;overflow:auto;padding:24px;';
  root.innerHTML = `
  <div data-stage style="display:grid;grid-template-columns:1.05fr .95fr;gap:36px;width:1180px;align-items:center;transform-origin:center center;">
    <div>
      <div style="font:700 12px/1 var(--font);letter-spacing:.22em;color:#FFC857;text-transform:uppercase;margin-bottom:10px;">A LIVING-ISLAND BUILDER</div>
      <h1 style="font:900 104px/0.85 var(--font);letter-spacing:-2px;margin:0;">
        <span style="color:#F2F5F8;">KEE</span><span style="color:#FFC857;">L</span>
      </h1>
      <p style="font:600 19px/1.45 var(--font);color:#F2F5F8;margin:14px 0 20px;max-width:480px;">You build on the back of a sleeping sea giant. Every block weighs on it. Lean too far and it rolls.</p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px;">
        <div class="keel-panel" style="padding:12px;">
          <div style="display:flex;gap:8px;align-items:center;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFC857" stroke-width="2"><rect x="3" y="13" width="18" height="6" rx="1"/><path d="M6 13V9h12v4"/></svg><span style="font:700 11px/1 var(--font);letter-spacing:.14em;color:#FFC857;">WEIGHT</span></div>
          <div style="font:600 12px/1.3 var(--font);color:#8FA3B8;margin-top:6px;">Every block has a weight in tons.</div>
        </div>
        <div class="keel-panel" style="padding:12px;">
          <div style="display:flex;gap:8px;align-items:center;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFB347" stroke-width="2"><path d="M4 20 L12 4 L20 20"/><line x1="8" y1="14" x2="16" y2="14"/></svg><span style="font:700 11px/1 var(--font);letter-spacing:.14em;color:#FFB347;">LIST</span></div>
          <div style="font:600 12px/1.3 var(--font);color:#8FA3B8;margin-top:6px;">Weight off centre tips the island. 35° capsizes.</div>
        </div>
        <div class="keel-panel" style="padding:12px;">
          <div style="display:flex;gap:8px;align-items:center;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4FD1C5" stroke-width="2"><path d="M4 6 Q12 14 20 6"/><path d="M4 18 Q12 10 20 18"/></svg><span style="font:700 11px/1 var(--font);letter-spacing:.14em;color:#4FD1C5;">THE DIVE</span></div>
          <div style="font:600 12px/1.3 var(--font);color:#8FA3B8;margin-top:6px;">Every two minutes the giant dives and the sea rises.</div>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
        <div data-diff="calm" style="padding:8px 16px;border-radius:999px;border:2px solid rgba(255,255,255,0.35);background:rgba(0,0,0,0.35);color:#fff;font:800 13px var(--font);cursor:pointer;">Calm Waters</div>
        <div data-diff="open" style="padding:8px 16px;border-radius:999px;border:2px solid #FFC857;background:#FFC857;color:#1a1a1a;font:800 13px var(--font);cursor:pointer;">Open Sea</div>
        <div data-diff="storm" style="padding:8px 16px;border-radius:999px;border:2px solid rgba(255,255,255,0.35);background:rgba(0,0,0,0.35);color:#fff;font:800 13px var(--font);cursor:pointer;">Storm</div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap;">
        <span class="keel-keycap">WASD</span><span class="keel-keycap">SPACE</span><span class="keel-keycap">LMB</span><span class="keel-keycap">RMB</span><span class="keel-keycap">TAB</span><span class="keel-keycap">ESC</span>
      </div>
      <button data-enter style="font:900 22px/1 var(--font);padding:16px 34px;border-radius:14px;background:#FFC857;color:#1a1a1a;border:none;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.35);">SET SAIL · ENTER</button>
      <div style="font:700 11px/1.4 var(--font);letter-spacing:.12em;color:#8FA3B8;margin-top:18px;">8 LEGS · BUILD ORDERS · WEIGHT VIEW · DAILY SEED</div>
    </div>
    <div style="position:relative;">
      <div class="keel-panel" style="padding:16px 18px;margin-bottom:12px;">
        <div style="font:700 11px/1 var(--font);letter-spacing:.16em;color:#8FA3B8;">DAILY SEED</div>
        <div style="font:900 34px/1 var(--font);color:#FFC857;font-variant-numeric:tabular-nums;margin-top:4px;" data-seed>20261130</div>
      </div>
      <div class="keel-panel" style="padding:16px 18px;margin-bottom:12px;">
        <div style="font:700 11px/1 var(--font);letter-spacing:.16em;color:#8FA3B8;">LEGS</div>
        <div style="font:900 34px/1 var(--font);color:#F2F5F8;font-variant-numeric:tabular-nums;margin-top:4px;">8</div>
      </div>
      <div class="keel-panel" style="padding:16px 18px;">
        <div style="font:700 11px/1 var(--font);letter-spacing:.16em;color:#8FA3B8;">BEST</div>
        <div style="font:900 34px/1 var(--font);color:#F2F5F8;font-variant-numeric:tabular-nums;margin-top:4px;" data-best>1,131</div>
      </div>
      <div style="font:700 10px/1.5 var(--font);letter-spacing:.16em;color:rgba(242,245,248,0.55);text-align:right;margin-top:10px;">THE GIANT · ASLEEP BENEATH YOUR ISLAND</div>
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
      root.style.display = 'flex';
    },
    hide() { root.style.display = 'none'; },
  };
}
export default createTitleScreen;
