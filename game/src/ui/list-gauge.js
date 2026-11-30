// LIST gauge: a sleek arc with green/yellow/red zones and a needle.
const CAP = 35;
const CX = 100, CY = 104, R = 78;

function pt(deg, r) {
  const th = Math.PI - (Math.min(CAP, Math.max(0, deg)) / CAP) * Math.PI;
  return [CX + Math.cos(th) * r, CY - Math.sin(th) * r];
}
function arc(d0, d1, r) {
  const [x0, y0] = pt(d0, r);
  const [x1, y1] = pt(d1, r);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function createListGauge() {
  const root = document.createElement('div');
  root.className = 'keel-panel';
  root.style.cssText = 'position:absolute;left:50%;top:20px;transform:translateX(-50%);width:206px;padding:10px 12px 6px;text-align:center;';
  root.innerHTML = `
    <div class="keel-label" style="margin-bottom:0;">LIST</div>
    <svg width="182" height="104" viewBox="0 0 200 114" style="display:block;margin:-2px auto 0;">
      <path d="${arc(0, CAP, R)}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="12" stroke-linecap="round"/>
      <path d="${arc(0, 10, R)}" fill="none" stroke="#5BE39B" stroke-width="9" stroke-linecap="round"/>
      <path d="${arc(10.8, 18, R)}" fill="none" stroke="#FFB347" stroke-width="9"/>
      <path d="${arc(18.8, 34.2, R)}" fill="none" stroke="#FF5A5F" stroke-width="9" stroke-linecap="round"/>
      <line data-needle x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - R + 6}" stroke="#F2F5F8" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${CX}" cy="${CY}" r="6" fill="#0b0f14" stroke="#F2F5F8" stroke-width="2.5"/>
    </svg>
    <div data-val class="keel-value good" style="font-size:34px;margin-top:-16px;">0.0°</div>
    <div style="font:700 9px/1.4 var(--font);letter-spacing:.16em;color:#8FA3B8;margin-top:3px;">CAPSIZE AT 35°</div>`;
  const needle = root.querySelector('[data-needle]');
  const val = root.querySelector('[data-val]');
  let lastBucket = '';

  return {
    el: root,
    update({ tiltDeg = 0 } = {}) {
      const deg = Math.min(CAP, Math.max(0, tiltDeg));
      const th = Math.PI - (deg / CAP) * Math.PI;
      needle.setAttribute('x2', (CX + Math.cos(th) * (R - 4)).toFixed(2));
      needle.setAttribute('y2', (CY - Math.sin(th) * (R - 4)).toFixed(2));
      val.textContent = `${tiltDeg.toFixed(1)}°`;
      const bucket = deg < 10 ? 'good' : deg < 18 ? 'warn' : 'danger';
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        val.className = 'keel-value ' + bucket;
      }
    },
  };
}
export default createListGauge;
