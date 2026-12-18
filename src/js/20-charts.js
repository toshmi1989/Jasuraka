/* ===== Chart toolkit: dependency-free SVG with hover, tooltips and entrance animation ===== */
const niceStep = max => { const raw = max / 4 || 1, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const colv = c => `var(--chart-${c})`;

function sparkline(vals, tone = ''){
  const v = vals.filter(x => x !== null), w = 90, hh = 34, max = Math.max(...v, 1), min = Math.min(...v, 0);
  const pts = v.map((x, i) => [i / Math.max(1, v.length - 1) * w, hh - 3 - (x - min) / (max - min || 1) * (hh - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const c = tone === 'warn' ? 'var(--amber)' : tone === 'bad' ? 'var(--red)' : tone === 'ind' ? 'var(--indigo)' : 'var(--teal)';
  const last = pts.at(-1);
  return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" aria-hidden="true"><path d="${d}L${w} ${hh}L0 ${hh}Z" style="fill:${c};opacity:.12"/><path class="draw" pathLength="1" style="--len:1;stroke:${c};fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round" d="${d}"/><circle cx="${last[0]}" cy="${last[1]}" r="3" style="fill:${c}"/></svg>`;
}

/* Generic category-axis chart: bars + lines + forecast fan + vertical marker. */
function timeChart(o){
  const W = 760, H = o.h || 290, m = {l: 46, r: 16, t: 14, b: 32}, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const n = o.labels.length, band = iw / n;
  const all = [];
  (o.bars ? o.bars.values : []).forEach(v => v !== null && all.push(v));
  (o.lines || []).forEach(l => l.values.forEach(v => v !== null && v !== undefined && all.push(v)));
  if (o.fan) o.fan.bands.forEach(b => all.push(b.hi));
  const st = niceStep(Math.max(...all, 1)), ymax = Math.ceil(Math.max(...all, 1) / st) * st;
  const X = i => m.l + (i + .5) * band, Y = v => m.t + ih - (v / ymax) * ih;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}"><g class="grid">`;
  for (let v = 0; v <= ymax + 1e-9; v += st) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, st < 1 ? 1 : 0)}</text>`;
  s += '</g>';
  const every = Math.ceil(n / (o.ticks || 9));
  o.labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) s += `<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(l)}</text>`; });
  if (o.threshold) s += ''; // reserved
  if (o.bars){
    const bw = Math.max(1.5, band * .66);
    o.bars.values.forEach((v, i) => { if (v === null) return; const hgt = ih - (Y(v) - m.t);
      s += `<rect class="grow" style="--i:${i % 40};fill:${o.bars.colors ? o.bars.colors[i] : colv('a')};opacity:${o.bars.colors ? 1 : .85}" x="${X(i) - bw/2}" y="${Y(v)}" width="${bw}" height="${hgt}" rx="${Math.min(4, bw/3)}"/>`; });
  }
  if (o.areas) (o.areas || []).forEach(a => {
    const seg = []; a.values.forEach((v, i) => { if (v !== null) seg.push([X(i), Y(v)]); });
    if (seg.length) s += `<path class="fade" style="fill:${colv(a.color)};opacity:.12" d="M${seg.map(p => p.join(' ')).join('L')}L${seg.at(-1)[0]} ${Y(0)}L${seg[0][0]} ${Y(0)}Z"/>`;
  });
  (o.lines || []).forEach((l, li) => {
    let d = '', pen = false;
    l.values.forEach((v, i) => { if (v === null || v === undefined){ pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
    s += `<path class="draw" pathLength="1" style="--len:1;fill:none;stroke:${colv(l.color)};stroke-width:${l.w || 2.2};stroke-linecap:round;stroke-linejoin:round;${l.dash ? 'stroke-dasharray:6 5;animation:none;stroke-dashoffset:0' : ''}" d="${d}"/>`;
  });
  if (o.fan){
    const f = o.fan, x = X(f.i), bw = Math.max(10, band * .8);
    f.bands.forEach((b, k) => { s += `<rect class="fade" style="--i:${k};fill:${colv('b')};opacity:${.14 + k * .1}" x="${x - bw/2}" y="${Y(b.hi)}" width="${bw}" height="${Math.max(1, Y(b.lo) - Y(b.hi))}" rx="4"/>`; });
    if (f.from !== undefined) s += `<line class="fade" style="stroke:${colv('b')};stroke-width:2;stroke-dasharray:5 4" x1="${X(f.i - 1)}" y1="${Y(f.from)}" x2="${x}" y2="${Y(f.median)}"/>`;
    s += `<circle class="pop" style="fill:${colv('b')};stroke:var(--card);stroke-width:2" cx="${x}" cy="${Y(f.median)}" r="5.5"/>`;
  }
  (o.marks || []).forEach((i, k) => { s += `<circle class="pop" style="--i:${k};fill:var(--card);stroke:${colv('c')};stroke-width:2.4" cx="${X(i)}" cy="${Y(o.bars ? o.bars.values[i] : o.lines[0].values[i])}" r="4.5"/>`; });
  if (o.vline !== undefined) s += `<line style="stroke:${colv('c')};stroke-width:1.6;stroke-dasharray:4 4" x1="${X(o.vline)}" x2="${X(o.vline)}" y1="${m.t}" y2="${m.t + ih}"/>`;
  s += `<line class="cross" style="stroke:var(--muted);stroke-dasharray:3 3;opacity:0" y1="${m.t}" y2="${m.t + ih}"/></svg>`;
  const wrap = h('div.chart', {html: s}), tip = h('div.tip'); wrap.append(tip);
  const svg = $('svg', wrap), cross = $('.cross', wrap);
  const idxAt = ev => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W; return Math.max(0, Math.min(n - 1, Math.floor((x - m.l) / band))); };
  const show = ev => {
    const i = idxAt(ev), r = svg.getBoundingClientRect(), px = X(i) / W * r.width;
    cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.style.opacity = 1;
    let html = `<b>${esc(o.labels[i])}</b>`;
    if (o.bars && o.bars.values[i] !== null) html += `<br>${esc(o.bars.name)}: <b>${fmt(o.bars.values[i], 0)}</b>`;
    (o.lines || []).forEach(l => { const v = l.values[i]; if (v !== null && v !== undefined) html += `<br><span style="color:${l.tip || '#9ee'}">●</span> ${esc(l.name)}: <b>${fmt(v, l.d ?? 1)}</b>`; });
    if (o.fan && i === o.fan.i) html += `<br>${esc(o.fan.name)}: <b>${fmt(o.fan.median, 0)}</b>` + o.fan.bands.slice().reverse().map(b => `<br>${esc(b.label)}: ${fmt(b.lo, 0)} – ${fmt(b.hi, 0)}`).join('');
    if (o.extra) html += o.extra(i);
    tip.innerHTML = html; tip.style.left = Math.max(60, Math.min(r.width - 60, px)) + 'px'; tip.style.top = '18%'; tip.classList.add('show');
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerleave', () => { tip.classList.remove('show'); cross.style.opacity = 0; });
  return wrap;
}

/* Forest plot: estimates with CI whiskers; log scale optional; reference line. */
function forest(rows, {log = true, ref = 1, fmtv = v => fmt(v, 2), unit = ''} = {}){
  const W = 600, rh = 46, H = rows.length * rh + 46, m = {l: 170, r: 100, t: 12, b: 30}, iw = W - m.l - m.r;
  const vals = rows.flatMap(r => [r.est, r.lo, r.hi]).filter(v => v !== null && v !== undefined && Number.isFinite(v) && (!log || v > 0));
  let lo = Math.min(...vals, ref), hi = Math.max(...vals, ref);
  if (log){ lo = Math.pow(10, Math.floor(Math.log10(lo * .8))); hi = Math.pow(10, Math.ceil(Math.log10(hi * 1.2))); } else { const p = (hi - lo) * .12 || 1; lo -= p; hi += p; }
  const sc = v => m.l + ((log ? Math.log(v) - Math.log(lo) : v - lo) / (log ? Math.log(hi) - Math.log(lo) : hi - lo)) * iw;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="forest plot"><g class="grid">`;
  const ticks = log ? [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].filter(t => t >= lo && t <= hi) : Array.from({length: 6}, (_, i) => lo + (hi - lo) * i / 5);
  ticks.forEach(t => { s += `<line x1="${sc(t)}" x2="${sc(t)}" y1="${m.t}" y2="${H - m.b}"/><text x="${sc(t)}" y="${H - 10}" text-anchor="middle">${log ? fmt(t, 1) : fmt(t, 2)}</text>`; });
  s += `</g><line style="stroke:var(--red);stroke-width:1.6;stroke-dasharray:5 4" x1="${sc(ref)}" x2="${sc(ref)}" y1="${m.t}" y2="${H - m.b}"/>`;
  rows.forEach((r, i) => {
    const y = m.t + i * rh + rh / 2, ok = r.est !== null && r.est !== undefined && Number.isFinite(r.est);
    s += `<text x="${m.l - 14}" y="${y + 4}" text-anchor="end" style="font-weight:650;fill:var(--ink);font-size:12.5px">${esc(r.label)}</text>`;
    if (!ok){ s += `<text x="${m.l + 10}" y="${y + 4}">${T('нет оценки', 'баҳо йўқ')}</text>`; return; }
    const hasCI = r.lo !== null && r.lo !== undefined && r.hi !== null;
    const sig = hasCI && (r.lo > ref || r.hi < ref);
    const col = sig ? 'var(--amber)' : 'var(--teal)';
    if (hasCI) s += `<line class="growx" style="--i:${i};stroke:${col};stroke-width:3;stroke-linecap:round" x1="${sc(r.lo)}" x2="${sc(r.hi)}" y1="${y}" y2="${y}"/>`;
    const q = Math.max(m.l, Math.min(W - m.r, sc(Math.max(r.est, lo))));
    s += `<path class="pop" style="--i:${i};fill:${col};stroke:var(--card);stroke-width:2;stroke-linejoin:round" d="M${q} ${y - 9}L${q + 9} ${y}L${q} ${y + 9}L${q - 9} ${y}Z"/>`;
    s += `<text x="${W - m.r + 14}" y="${y - 2}" style="font-weight:700;fill:var(--ink)">${fmtv(r.est)}${unit}</text><text x="${W - m.r + 14}" y="${y + 12}">${hasCI ? fmtv(r.lo) + ' – ' + fmtv(r.hi) : T('ДИ нет', 'ИО йўқ')}</text>`;
  });
  return h('div.chart', {style:{maxWidth:'720px'}, html: s + '</svg>'});
}

/* Horizontal proportion bars with Wilson whiskers. rows: [{label, p, lo, hi, n, k, tone}] */
function propBars(rows, {max} = {}){
  const W = 600, rh = 50, H = rows.length * rh + 34, m = {l: 150, r: 100, t: 8, b: 26}, iw = W - m.l - m.r;
  const mx = max || Math.min(1, Math.max(...rows.map(r => r.hi ?? r.p ?? 0), .1) * 1.15);
  const X = v => m.l + v / mx * iw;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="proportions"><g class="grid">`;
  for (let v = 0; v <= mx + 1e-9; v += mx > .5 ? .1 : mx > .25 ? .05 : .025) s += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text x="${X(v)}" y="${H - 8}" text-anchor="middle">${fmt(v * 100, 0)}%</text>`;
  s += '</g>';
  rows.forEach((r, i) => {
    const y = m.t + i * rh + 8;
    s += `<text x="${m.l - 12}" y="${y + 17}" text-anchor="end" style="font-weight:650;fill:var(--ink)">${esc(r.label)}</text>`;
    if (r.p === null || r.p === undefined){ s += `<text x="${m.l + 8}" y="${y + 17}">${T('нет оценки (знаменатель 0)', 'баҳо йўқ (махраж 0)')}</text>`; return; }
    s += `<rect class="growx" style="--i:${i};fill:${colv(r.color || 'a')};opacity:.85" x="${m.l}" y="${y}" width="${Math.max(1, X(r.p) - m.l)}" height="24" rx="7"/>`;
    if (r.lo !== null && r.lo !== undefined) s += `<g class="fade" style="--i:${i}"><line style="stroke:var(--ink);stroke-width:2" x1="${X(r.lo)}" x2="${X(r.hi)}" y1="${y + 12}" y2="${y + 12}"/><line style="stroke:var(--ink);stroke-width:2" x1="${X(r.lo)}" x2="${X(r.lo)}" y1="${y + 5}" y2="${y + 19}"/><line style="stroke:var(--ink);stroke-width:2" x1="${X(r.hi)}" x2="${X(r.hi)}" y1="${y + 5}" y2="${y + 19}"/></g>`;
    s += `<text x="${W - m.r + 12}" y="${y + 10}" style="font-weight:750;fill:var(--ink);font-size:14px">${pct(r.p)}</text><text x="${W - m.r + 12}" y="${y + 25}">${r.k !== undefined ? fmt(r.k, 0) + ' / ' + fmt(r.n, 0) : ''}</text>`;
  });
  return h('div.chart', {style:{maxWidth:'720px'}, html: s + '</svg>'});
}

/* Semi-circle gauge, optionally with CI arc. v in [0,1] unless max given. */
function gauge(v, {label, sub, ciA, color = 'a', max = 1, text} = {}){
  const R = 62, cx = 80, cy = 78, ang = x => Math.PI * (1 - Math.min(1, Math.max(0, x / max)));
  const pt = (x, r = R) => [cx + r * Math.cos(ang(x)), cy - r * Math.sin(ang(x))];
  const arc = (a, b, r = R) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1} ${y1}A${r} ${r} 0 ${(b - a) / max > .5 ? 1 : 0} 1 ${x2} ${y2}`; };
  let s = `<svg viewBox="0 0 160 100" role="img" aria-label="${esc(label)} ${text || pct(v)}"><path d="${arc(0, max * .9999)}" style="fill:none;stroke:var(--bg2);stroke-width:12;stroke-linecap:round"/>`;
  if (ciA && ciA[0] !== null) s += `<path d="${arc(ciA[0], ciA[1], R + 10)}" style="fill:none;stroke:${colv(color)};opacity:.35;stroke-width:4;stroke-linecap:round"/>`;
  if (v !== null && v !== undefined) s += `<path class="draw" pathLength="1" style="--len:1;fill:none;stroke:${colv(color)};stroke-width:12;stroke-linecap:round" d="${arc(0, Math.max(v, .0001))}"/>`;
  s += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" style="font:700 22px var(--font);fill:var(--ink)">${text || pct(v)}</text></svg>`;
  return h('div', {style:{textAlign:'center'}}, h('div.chart', {style:{maxWidth:'190px',margin:'0 auto'}, html: s}), h('b', label), sub && h('div.small.muted', sub));
}

function donut(parts, {size = 150, center} = {}){
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1, R = 52, C = 2 * Math.PI * R; let off = 0;
  let s = `<svg viewBox="0 0 140 140" width="${size}" height="${size}" role="img"><circle cx="70" cy="70" r="${R}" style="fill:none;stroke:var(--bg2);stroke-width:18"/>`;
  parts.forEach((p, i) => { const len = p.v / tot * C; s += `<circle class="fade" style="--i:${i};fill:none;stroke:${p.color};stroke-width:18;stroke-dasharray:${len} ${C - len};stroke-dashoffset:${-off};transform:rotate(-90deg);transform-origin:70px 70px"><title>${esc(p.label)}: ${p.v}</title></circle>`; off += len; });
  if (center) s += `<text x="70" y="68" text-anchor="middle" style="font:750 22px var(--font);fill:var(--ink)">${center[0]}</text><text x="70" y="86" text-anchor="middle" style="font-size:10px">${center[1] || ''}</text>`;
  return h('div.donut-wrap', h('div', {html: s + '</svg>'}), h('div.stack', {style:{gap:'6px'}}, parts.map(p => h('div.small', h('i', {style:{display:'inline-block',width:'11px',height:'11px',borderRadius:'3px',background:p.color,marginRight:'8px'}}), p.label + ': ', h('b', p.v)))));
}

function stackBar(parts){
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1;
  return h('div', h('div', {style:{display:'flex',height:'16px',borderRadius:'9px',overflow:'hidden',background:'var(--bg2)'}}, parts.map(p => h('div', {title: p.label + ': ' + p.v, style:{width: (p.v / tot * 100) + '%', background: p.color, transition:'width 1s var(--ease)'}}))),
    h('div.legend', parts.map(p => h('span', h('i', {style:{background:p.color}}), p.label + ' ', h('b', p.v)))));
}

/* 2x2 confusion/contingency matrix with intensity by share. */
function matrix2(cells, {rowLbl, colLbl, headers, labels}){
  const tot = cells.reduce((a, b) => a + b, 0) || 1, cols = ['var(--teal)', 'var(--amber)', 'var(--red)', 'var(--indigo)'];
  const c = (i) => h('div.c', {title: labels[i], style:{background: cols[i], opacity: .55 + .45 * cells[i] / Math.max(...cells, 1)}}, fmt(cells[i], 0), h('small', labels[i] + ' · ' + fmt(cells[i] / tot * 100, 1) + '%'));
  return h('div.matrix', h('div.h', ''), h('div.h', colLbl[0]), h('div.h', colLbl[1]), h('div.h', rowLbl[0]), c(0), c(1), h('div.h', rowLbl[1]), c(2), c(3));
}

/* DAG with fixed pleasing layout for the RC13 example graph. Adjusted nodes are highlighted. */
function dagChart(edges, adjust, exposure = 'Exposure', outcome = 'Outcome'){
  const pos = {Confounder:[190,40], Unmeasured:[470,40], Exposure:[70,150], Mediator:[310,150], Outcome:[550,150], Collider:[310,250]};
  const nodes = [...new Set(edges.flat())]; nodes.forEach((nm, i) => { if (!pos[nm]) pos[nm] = [70 + i * 110, 60]; });
  let s = `<svg viewBox="0 0 620 290" class="dag" role="img" aria-label="DAG"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--muted)"/></marker></defs>`;
  edges.forEach(([a, b], i) => { const [x1, y1] = pos[a], [x2, y2] = pos[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    s += `<line class="growx" style="--i:${i};stroke:var(--muted);stroke-width:1.8" marker-end="url(#ah)" x1="${x1 + ux * 46}" y1="${y1 + uy * 20}" x2="${x2 - ux * 50}" y2="${y2 - uy * 22}"/>`; });
  nodes.forEach((nm, i) => { const [x, y] = pos[nm], adj = adjust.includes(nm), un = nm === 'Unmeasured';
    const fill = nm === exposure ? 'var(--teal)' : nm === outcome ? 'var(--indigo)' : adj ? 'var(--green)' : un ? 'transparent' : 'var(--card2)', tc = [exposure, outcome].includes(nm) || adj ? '#fff' : 'var(--ink)';
    s += `<g class="pop" style="--i:${i}"><rect x="${x - 44}" y="${y - 19}" width="88" height="38" rx="19" style="fill:${fill};stroke:${un ? 'var(--muted)' : 'var(--line)'};stroke-width:1.6;${un ? 'stroke-dasharray:4 3' : ''}"/><text x="${x}" y="${y + 4}" text-anchor="middle" style="fill:${tc}">${esc(nm)}</text></g>`; });
  return h('div.chart', {html: s + '</svg>'});
}
