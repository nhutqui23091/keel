// Balance board: top-down island outline, safe ring, live COM dot and list arrow.
export function createBalanceBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 400; canvas.height = 400;
  canvas.style.width = '176px';
  canvas.style.height = '176px';
  canvas.style.display = 'block';
  const ctx = canvas.getContext('2d');
  const R = 200;
  const ISLAND = 150;

  function draw({ comX = 0, comZ = 0, tiltX = 0, tiltZ = 0, port = 0, starboard = 0, radius = 28 } = {}) {
    ctx.clearRect(0, 0, 400, 400);
    // safe ring
    ctx.beginPath();
    ctx.arc(R, R, ISLAND * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(91,227,155,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(91,227,155,0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    // island outline
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const wob = 1 + Math.sin(a * 3) * 0.06 + Math.cos(a * 5) * 0.04;
      const x = R + Math.cos(a) * ISLAND * wob;
      const y = R + Math.sin(a) * ISLAND * wob;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(31,122,132,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(79,209,197,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // list arrow (downhill direction)
    const ax = Math.sin(tiltZ) * 90;
    const az = -Math.sin(tiltX) * 90;
    const len = Math.hypot(ax, az);
    if (len > 2) {
      const nx = ax / len, nz = az / len;
      ctx.beginPath();
      ctx.moveTo(R, R);
      ctx.lineTo(R + nx * (60 + len * 0.5), R + nz * (60 + len * 0.5));
      ctx.strokeStyle = '#FF5A5F';
      ctx.lineWidth = 4;
      ctx.stroke();
      const ex = R + nx * (60 + len * 0.5), ey = R + nz * (60 + len * 0.5);
      ctx.beginPath();
      ctx.moveTo(ex + nx * 12, ey + nz * 12);
      ctx.lineTo(ex - nz * 9, ey + nx * 9);
      ctx.lineTo(ex + nz * 9, ey - nx * 9);
      ctx.closePath();
      ctx.fillStyle = '#FF5A5F';
      ctx.fill();
    }
    // centre of mass dot
    const px = R + (comX / radius) * ISLAND;
    const py = R + (comZ / radius) * ISLAND;
    const inRing = Math.hypot(px - R, py - R) < ISLAND * 0.55;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = inRing ? '#5BE39B' : '#FFB347';
    ctx.fill();
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 3;
    ctx.stroke();
    // centre cross
    ctx.beginPath();
    ctx.moveTo(R - 6, R); ctx.lineTo(R + 6, R);
    ctx.moveTo(R, R - 6); ctx.lineTo(R, R + 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  draw();
  const panel = document.createElement('div');
  panel.className = 'keel-panel';
  panel.style.cssText = 'position:absolute;right:20px;bottom:112px;width:220px;padding:10px 12px 8px;';
  const head = document.createElement('div');
  head.className = 'keel-label';
  head.style.cssText = 'margin:0 0 4px;display:flex;justify-content:space-between;';
  head.innerHTML = '<span>BALANCE</span><span data-tilt style="color:#F2F5F8;font-variant-numeric:tabular-nums;">0.0°</span>';
  const stage = document.createElement('div');
  stage.style.cssText = 'display:flex;justify-content:center;';
  stage.appendChild(canvas);
  const foot = document.createElement('div');
  foot.style.cssText = 'display:flex;justify-content:space-between;font:700 10px/1.3 var(--font);color:#8FA3B8;letter-spacing:.04em;margin-top:4px;font-variant-numeric:tabular-nums;';
  foot.innerHTML = '<span data-port>PORT +0 t</span><span data-starboard>STBD +0 t</span>';
  panel.append(head, stage, foot);
  const tiltEl = head.querySelector('[data-tilt]');
  const portEl = foot.querySelector('[data-port]');
  const starEl = foot.querySelector('[data-starboard]');

  return {
    el: panel,
    canvas,
    draw,
    update(s) {
      draw(s);
      tiltEl.textContent = (s.tiltDeg || 0).toFixed(1) + '°';
      tiltEl.style.color = (s.tiltDeg || 0) > 18 ? '#FF5A5F' : (s.tiltDeg || 0) > 10 ? '#FFB347' : '#5BE39B';
      // the load added since launch, signed: a plus is weight this run put on
      // that side, which is exactly what the keel solver is tilting on
      const signed = (v) => (v >= 0 ? '+' : '\u2212') + Math.abs(Math.round(v)).toLocaleString('en-US');
      portEl.textContent = `PORT ${signed(s.port || 0)} t`;
      starEl.textContent = `STBD ${signed(s.starboard || 0)} t`;
      portEl.style.color = (s.port || 0) > 0 ? '#FFB347' : '#8FA3B8';
      starEl.style.color = (s.starboard || 0) > 0 ? '#FFB347' : '#8FA3B8';
    },
  };
}
export default createBalanceBoard;
