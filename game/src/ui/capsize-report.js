// Capsize report: a dark glass card on the left half with the grade, why the
// keel rolled, the fix, the list-angle replay chart, score rows and actions.
const GRADE_COLOR = { S: '#4FD1C5', A: '#9BDB58', B: '#FFC857', C: '#FF9B4A', D: '#FF5A5F' };

export function gradeFor(maxTilt) {
  if (maxTilt < 20) return 'S';
  if (maxTilt < 28) return 'A';
  if (maxTilt < 40) return 'B';
  if (maxTilt < 50) return 'C';
  return 'D';
}

// Stars are the grade, in gold: one rule for the card, so a D can never show
// three stars and an S can never show one.
export function starsFor(grade) {
  if (grade === 'S' || grade === 'A') return 3;
  if (grade === 'B') return 2;
  return 1;
}

function starsSVG(n) {
  let s = '';
  for (let i = 0; i < 3; i++) {
    s += `<svg viewBox="0 0 24 24" width="19" height="19"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z" fill="${i < n ? '#FFC857' : 'rgba(255,255,255,0.14)'}" stroke="${i < n ? '#7a5410' : 'rgba(255,255,255,0.22)'}" stroke-width="1"/></svg>`;
  }
  return s;
}

function drawRoll(canvas, roll, dives, tipIndex) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(240, canvas.clientWidth || 520), h = canvas.clientHeight || 150;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const pad = { l: 46, r: 12, t: 14, b: 18 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const maxDeg = Math.max(42, ...roll) * 1.06;
  const X = i => pad.l + (i / Math.max(1, roll.length - 1)) * iw;
  const Y = d => pad.t + ih - (d / maxDeg) * ih;

  c.font = '600 10px "Segoe UI", system-ui, sans-serif';
  c.textAlign = 'right'; c.textBaseline = 'middle';
  for (const g of [0, 10, 20, 30, 35]) {
    const y = Y(g);
    c.strokeStyle = g === 35 ? 'rgba(255,90,95,0.55)' : 'rgba(255,255,255,0.08)';
    c.lineWidth = 1;
    c.setLineDash(g === 35 ? [5, 4] : []);
    c.beginPath(); c.moveTo(pad.l, y); c.lineTo(w - pad.r, y); c.stroke();
    c.setLineDash([]);
    c.fillStyle = g === 35 ? '#FF7A7F' : 'rgba(198,220,228,0.55)';
    c.fillText(g === 35 ? '35°' : String(g), pad.l - 6, y);
  }
  // the capsize line is labelled inside the plot at its left end, clear of the
  // marker and the tip label that end the run at the right edge
  c.textAlign = 'left'; c.fillStyle = 'rgba(255,122,127,0.75)'; c.font = '800 9px "Segoe UI", system-ui, sans-serif';
  c.fillText('CAPSIZE AT 35\u00b0', pad.l + 4, Y(35) - 5);

  // the run
  c.beginPath(); c.moveTo(X(0), Y(roll[0]));
  for (let i = 1; i < roll.length; i++) c.lineTo(X(i), Y(roll[i]));
  c.lineTo(X(roll.length - 1), Y(0)); c.lineTo(X(0), Y(0)); c.closePath();
  const grad = c.createLinearGradient(0, pad.t, 0, pad.t + ih);
  grad.addColorStop(0, 'rgba(255,155,74,0.32)');
  grad.addColorStop(0.6, 'rgba(79,209,197,0.10)');
  grad.addColorStop(1, 'rgba(79,209,197,0.01)');
  c.fillStyle = grad; c.fill();
  c.beginPath(); c.moveTo(X(0), Y(roll[0]));
  for (let i = 1; i < roll.length; i++) c.lineTo(X(i), Y(roll[i]));
  c.strokeStyle = '#5FE0CF'; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke();

  // dive markers
  c.font = '800 8px "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center';
  let diveRow = 0, lastDiveX = -999;
  for (const i of dives) {
    if (i < 0 || i >= roll.length) continue;
    const x = X(i);
    c.strokeStyle = 'rgba(79,209,197,0.35)'; c.lineWidth = 1; c.setLineDash([2, 3]);
    c.beginPath(); c.moveTo(x, Y(0)); c.lineTo(x, Y(roll[i])); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#4FD1C5';
    c.beginPath(); c.moveTo(x, Y(roll[i]) - 7); c.lineTo(x - 4.5, Y(roll[i]) - 1); c.lineTo(x + 4.5, Y(roll[i]) - 1); c.closePath(); c.fill();
    c.fillStyle = 'rgba(79,209,197,0.8)';
    // keep the tag inside the plot and stagger close markers so tags never collide
    const lx = Math.min(w - pad.r - 16, Math.max(pad.l + 16, x));
    diveRow = lx - lastDiveX < 40 ? 1 - diveRow : 0;
    lastDiveX = lx;
    c.fillText('DIVE', lx, pad.t + 8 + diveRow * 11);
  }

  // the block that tipped it
  if (tipIndex >= 0 && tipIndex < roll.length) {
    const x = X(tipIndex), y = Y(roll[tipIndex]);
    c.strokeStyle = 'rgba(255,90,95,0.5)'; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, Y(0)); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#FF5A5F';
    c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,90,95,0.45)'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 8.5, 0, Math.PI * 2); c.stroke();
    c.font = '800 10px "Segoe UI", system-ui, sans-serif';
    c.textAlign = 'right'; c.fillStyle = '#FF8A8D';
    // below the marker, clear of the 35° line and the DIVE tags above
    c.fillText('BASALT · 5 t', Math.min(x - 10, w - pad.r - 10), y + 15);
  }

  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = '600 9px "Segoe UI", system-ui, sans-serif';
  c.fillStyle = 'rgba(198,220,228,0.45)';
  c.fillText('START', pad.l, h - 4);
  c.textAlign = 'right'; c.fillText('CAPSIZE', w - pad.r, h - 4);
}

export function createCapsizeReport({ onRetry, onNewSeed } = {}) {
  const root = document.createElement('div');
  root.id = 'capsize-report';
  root.style.cssText = 'position:fixed;inset:0;z-index:11;display:none;pointer-events:none;font-family:var(--font);';
  root.innerHTML = `
  <div class="cr-card">
    <div class="cr-top"><span class="cr-eyebrow">VOYAGE ENDED</span><span class="cr-meta" id="cr-meta">SEED · STORM</span></div>
    <div class="cr-hero">
      <div class="cr-grade" id="cr-grade">C</div>
      <div class="cr-herotext">
        <div class="cr-title">CAPSIZED</div>
        <div class="cr-sub">THE KEEL ROLLED PAST 35°</div>
      </div>
    </div>
    <div class="cr-block">
      <h4>WHY IT ROLLED</h4>
      <p id="cr-why"></p>
    </div>
    <div class="cr-block cr-fix">
      <h4>FIX</h4>
      <p id="cr-fix"></p>
    </div>
    <div class="cr-chart">
      <h4>THE ROLL, REPLAYED <span>LIST ANGLE OVER THE RUN</span></h4>
      <canvas id="cr-canvas"></canvas>
    </div>
    <div class="cr-rows" id="cr-rows"></div>
    <div class="cr-foot">
      <div class="cr-stars" id="cr-stars"></div>
      <div class="cr-salvage" id="cr-salvage">SALVAGE +6 BRASS</div>
    </div>
    <div class="cr-actions">
      <button id="cr-retry">RETRY SEED · R</button>
      <button id="cr-new" class="cr-ghost">NEW SEED · N</button>
    </div>
  </div>`;

  const style = document.createElement('style');
  style.textContent = `
  #capsize-report .cr-card{position:absolute;left:26px;top:50%;transform:translateY(-50%);width:min(46vw,590px);padding:20px 22px 18px;border-radius:20px;
    background:linear-gradient(155deg,rgba(11,20,29,0.94),rgba(7,13,20,0.86));border:1px solid rgba(255,255,255,0.14);
    box-shadow:0 30px 90px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.06);backdrop-filter:blur(12px);pointer-events:auto;color:#EAF3F6;}
  #capsize-report .cr-top{display:flex;justify-content:space-between;align-items:center;font:800 10px/1 var(--font);letter-spacing:.16em;color:rgba(200,222,230,0.6);}
  #capsize-report .cr-meta{color:#FFC857;letter-spacing:.1em;}
  #capsize-report .cr-hero{display:flex;align-items:center;gap:16px;margin:8px 0 6px;}
  #capsize-report .cr-grade{font:900 88px/0.9 var(--font);letter-spacing:-2px;color:#FFC857;text-shadow:0 0 26px rgba(255,200,87,0.35),0 4px 12px #000;min-width:66px;text-align:center;}
  #capsize-report .cr-title{font:900 34px/1 var(--font);letter-spacing:1px;color:#F4F8FA;text-shadow:0 2px 6px #000;}
  #capsize-report .cr-sub{font:800 12px/1.4 var(--font);letter-spacing:.12em;color:#FF7A7F;margin-top:4px;}
  #capsize-report .cr-block{margin-top:9px;padding:9px 12px;border-radius:11px;background:rgba(255,255,255,0.045);border-left:3px solid rgba(255,122,127,0.8);}
  #capsize-report .cr-fix{border-left-color:#4FD1C5;background:rgba(79,209,197,0.07);margin-top:7px;}
  #capsize-report h4{margin:0 0 3px;font:800 10px/1 var(--font);letter-spacing:.16em;color:rgba(205,226,233,0.66);}
  #capsize-report .cr-block p{margin:0;font:700 14px/1.35 var(--font);color:#E6F0F3;}
  #capsize-report .cr-chart{margin-top:11px;}
  #capsize-report .cr-chart h4{display:flex;justify-content:space-between;align-items:baseline;}
  #capsize-report .cr-chart h4 span{font-weight:700;letter-spacing:.1em;color:rgba(198,220,228,0.4);}
  #capsize-report #cr-canvas{display:block;width:100%;height:142px;margin-top:4px;border-radius:10px;background:rgba(4,10,16,0.55);}
  #capsize-report .cr-rows{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin-top:9px;}
  #capsize-report .cr-row{display:flex;justify-content:space-between;font:700 12px/1.5 var(--font);color:rgba(214,232,238,0.8);border-bottom:1px dashed rgba(255,255,255,0.07);}
  #capsize-report .cr-row b{color:#fff;font-weight:800;}
  #capsize-report .cr-row.cr-total{border-bottom:0;color:#FFC857;}
  #capsize-report .cr-total b{color:#FFC857;}
  #capsize-report .cr-foot{display:flex;justify-content:space-between;align-items:center;margin-top:11px;}
  #capsize-report .cr-stars{display:flex;gap:4px;}
  #capsize-report .cr-salvage{font:800 11px/1 var(--font);letter-spacing:.12em;color:#FFC857;padding:7px 10px;border-radius:8px;background:rgba(255,200,87,0.1);border:1px solid rgba(255,200,87,0.25);}
  #capsize-report .cr-actions{display:flex;gap:9px;margin-top:12px;}
  #capsize-report button{flex:1;cursor:pointer;padding:11px 8px;border-radius:10px;border:1px solid rgba(255,200,87,0.5);
    background:linear-gradient(180deg,#FFD27A,#F0A83E);color:#231505;font:900 11px/1 var(--font);letter-spacing:.11em;box-shadow:0 4px 0 #8a5a12;}
  #capsize-report button:active{transform:translateY(2px);box-shadow:0 2px 0 #8a5a12;}
  #capsize-report button.cr-ghost{background:rgba(255,255,255,0.06);color:#E6F0F3;border-color:rgba(255,255,255,0.24);box-shadow:0 4px 0 rgba(0,0,0,0.35);}
  `;
  document.head.appendChild(style);
  document.body.appendChild(root);

  const $ = id => root.querySelector('#' + id);
  let data = null;
  $('cr-retry').addEventListener('click', () => onRetry && onRetry());
  $('cr-new').addEventListener('click', () => onNewSeed && onNewSeed());

  return {
    el: root,
    show(d) {
      data = d;
      const grade = d.grade || gradeFor(d.maxTilt);
      const gc = GRADE_COLOR[grade] || GRADE_COLOR.C;
      const g = $('cr-grade');
      g.textContent = grade; g.style.color = gc;
      g.style.textShadow = `0 0 26px ${gc}66, 0 4px 12px #000`;
      $('cr-meta').textContent = `SEED ${d.seed} · ${d.difficulty || 'STORM'}`;
      $('cr-why').textContent = d.why;
      $('cr-fix').textContent = d.fix;
      $('cr-rows').innerHTML = (d.scores || []).map(r =>
        `<div class="cr-row${r.total ? ' cr-total' : ''}"><span>${r.label}</span><b>${r.value}</b></div>`).join('');
      $('cr-stars').innerHTML = starsSVG(d.stars || 0);
      $('cr-salvage').textContent = `SALVAGE +${d.salvage || 0} BRASS`;
      root.style.display = 'block';
      requestAnimationFrame(() => drawRoll($('cr-canvas'), d.roll, d.dives || [], d.tipIndex == null ? -1 : d.tipIndex));
    },
    hide() { root.style.display = 'none'; },
    redraw() { if (data && root.style.display !== 'none') drawRoll($('cr-canvas'), data.roll, data.dives || [], data.tipIndex); },
    get data() { return data; },
  };
}
export default createCapsizeReport;
