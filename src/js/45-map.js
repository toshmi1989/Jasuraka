/* ===== Situation map of Uzbekistan =====
   Geometry: Natural Earth 10m (public domain), simplified (data/geo.json).
   Relief: SCHEMATIC — interpolated from ~120 approximate anchor elevations, not an elevation model.
   Epidemiological values: SYNTHETIC (seeded generator) — no real surveillance data is used or implied. */
const MV = (() => {
  const [x0, y0, x1, y1] = GEO.bbox, k = Math.cos(41.3 * Math.PI / 180), W = 1000, sc = W / ((x1 - x0) * k), H = Math.round((y1 - y0) * sc);
  return {W, H, x0, y0, x1, y1, k, sc, px: lon => (lon - x0) * k * sc, py: lat => H - (lat - y0) * sc};
})();
const WEEKS = 52, W_END = Date.UTC(2026, 11, 14);
const wdate = w => new Date(W_END - (WEEKS - 1 - w) * 604800000).toISOString().slice(0, 10);
const MAP = {cat:'inf', prof:'', metric:'per100k', w: WEEKS - 1, play:false, speed:1, layers:{relief:true, water:true, labels:true, beacons:true, only:false}, sel:null, z:1, tx:0, ty:0, tm:null};
let MD = null; // synthetic series cache: `${profile}|${region}` -> {cases, exp, thr, sig}

/* ---------- synthetic generator ---------- */
const hstr = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return (Math.imul(h ^ h >>> 16, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909)) >>> 0; };
const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.2831853 * r());
const BASE = {vpd:.8, resp:28, food:9, blood:3.5, vector:1.6, zoo:.7, contact:5, amr:7, ncd:24, cancer:5, mental:8};
const SEAS = (cat, doy) => { const c = (peak, amp, w = 365) => 1 + amp * Math.cos(2 * Math.PI * (doy - peak) / w); return cat === 'resp' ? c(15, .6) : cat === 'food' ? c(210, .7) : cat === 'vector' ? Math.max(.1, c(225, 1.1)) : cat === 'zoo' ? c(150, .5) : cat === 'vpd' ? c(80, .4) : 1 + .1 * Math.cos(2 * Math.PI * doy / 365); };
const first = (c, i = 0) => REG.profiles.filter(p => p.category === c)[i].id;
const CURATED = () => [[first('vpd'), ['FA','AN','NG'], 45, 9, 3.4], [first('resp'), ['TK','TO','SA'], 47, 7, 2.5], [first('food'), ['QA','SU'], 44, 10, 3.1], [first('vector'), ['SU','BU'], 46, 8, 3.8], [first('zoo'), ['QR','XO'], 48, 6, 3.2], [first('contact'), ['BU'], 49, 5, 2.9], [first('amr'), ['TK'], 41, 11, 2.3], [first('blood'), ['SA'], 46, 7, 2.6], [first('vpd', 1), ['JI','SI'], 40, 6, 3.6]];
function buildMapData(){
  if (MD) return MD; MD = {}; const ev = {};
  CURATED().forEach(([pid, rs, st, du, pk]) => rs.forEach(r => ev[pid + '|' + r] = [st, du, pk]));
  for (const p of REG.profiles){
    const pScale = .3 + 1.4 * rng(hstr('p' + p.id))(), base = BASE[p.category] * pScale;
    for (const r of GEO.regions){
      const key = p.id + '|' + r.id, R = rng(hstr(key)), rScale = .6 + .9 * rng(hstr(r.id + p.category))(), lam0 = base * rScale * r.pop / 100;
      let e = ev[key]; if (!e && R() < .012) e = [34 + Math.floor(R() * 14), 3 + Math.floor(R() * 4), 2 + R() * 2];
      const cases = Array.from({length: WEEKS}, (_, w) => {
        const doy = (new Date(W_END - (WEEKS - 1 - w) * 604800000) - Date.UTC(2026, 0, 0)) / 864e5, lam = lam0 * SEAS(p.category, (doy + 365) % 365);
        let add = 0; if (e && w >= e[0] && w < e[0] + e[1]){ const f = Math.min(1, (w - e[0] + 1) / (e[1] * .6)) * (w - e[0] < e[1] * .6 ? 1 : 1 - (w - e[0] - e[1] * .6) / (e[1] * .5)); add = Math.max(0, f) * ((e[2] - 1) * lam + (lam < 4 ? 4 * (e[2] - 1) : 0)); }
        return Math.max(0, Math.round(lam + add + Math.sqrt(lam) * gauss(R) * .9));
      });
      const res = calc('weekly', cases.map((c, w) => ({date: wdate(w), cases: c})));
      MD[key] = {cases, exp: res.map(x => x.expected), thr: res.map(x => x.threshold), sig: res.map(x => x.signal === true && x.cases >= 4 && x.cases >= 1.25 * x.threshold)};
    }
  }
  let best = 0, bw = WEEKS - 1; for (let w = 36; w < WEEKS; w++){ let n = 0; for (const k in MD) if (MD[k].sig[w]) n++; if (n >= best){ best = n; bw = w; } } if (!MAP.init){ MAP.w = bw; MAP.init = 1; }
  return MD;
}
const selProfiles = () => REG.profiles.filter(p => MAP.prof ? p.id === MAP.prof : MAP.cat === 'inf' ? !NONINF.has(p.category) : p.category === MAP.cat);
function aggregate(){
  const ps = selProfiles(), out = {};
  for (const r of GEO.regions){
    const a = {cases: Array(WEEKS).fill(0), sig: Array(WEEKS).fill(0), ratio: Array(WEEKS).fill(0), who: Array.from({length: WEEKS}, () => []), thr: Array(WEEKS).fill(null)};
    for (const p of ps){ const d = MD[p.id + '|' + r.id]; for (let w = 0; w < WEEKS; w++){ a.cases[w] += d.cases[w]; if (d.sig[w]){ a.sig[w]++; a.ratio[w] = Math.max(a.ratio[w], d.cases[w] / Math.max(d.thr[w], 1)); a.who[w].push(p.id); } } }
    if (ps.length === 1) a.thr = MD[ps[0].id + '|' + r.id].thr;
    out[r.id] = a;
  }
  return out;
}
const regionById = id => GEO.regions.find(r => r.id === id);
const rshort = r => S.lang === 'uz' ? r.uz.replace(' вилояти', '').replace(' Республикаси', '').replace(' шаҳри', ' (ш.)') : r.ru.replace(' область', '').replace('Республика ', '').replace('г. ', 'г. ');
const rname = r => S.lang === 'uz' ? r.uz : r.ru;

/* ---------- schematic relief ---------- */
const ANCH = [[44.2,59.2,60],[43,59.5,70],[42.46,59.61,75],[41.9,57.2,60],[41.55,60.63,100],[41,61.5,110],[40.2,62.2,150],[39.5,63.2,190],[39.77,64.42,225],[41.5,63,160],[42.8,62.5,110],[43.8,61,90],[44.5,56.5,170],[43.4,56,210],[42.5,56.5,190],[41.8,55.9,120],[40.9,64.2,200],[41.8,64.6,170],[42.5,64,130],[40.08,65.38,350],[40.6,65.8,1100],[40.7,66.6,1600],[38.86,65.79,380],[38.3,65,300],[38,64,230],[37.6,63.5,240],[39.65,66.96,700],[39.9,66.6,600],[39.4,68.4,2800],[39.4,69.4,3200],[39.1,70.4,3600],[39.3,67.8,2000],[38.8,67.3,2200],[38.7,67.9,3300],[38.6,68.6,3600],[38.7,69.5,3200],[38,66.9,1200],[37.8,67.5,1300],[37.9,68.2,1700],[37.3,66.4,500],[37.7,66.4,1100],[37.22,67.28,300],[37.6,67.2,450],[37.5,68,600],[41.3,69.24,440],[41,69.8,500],[41.6,69.9,1500],[41.9,70.3,2800],[41.8,70.9,3400],[41.45,70.5,2600],[41.1,70,1500],[40.9,69.6,900],[40.95,70.4,2500],[41.2,71,2200],[40.5,71,420],[40.4,71.8,580],[40.78,72.34,480],[41,71.67,450],[40.2,70.5,600],[40.2,72.5,900],[40.3,73.5,2500],[40.9,73.5,2300],[41.4,72.5,1800],[41.6,73.5,2800],[40,71,1700],[39.9,72.5,2800],[40.5,68.8,270],[40.12,67.84,380],[40.6,67.5,300],[40.8,67,250],[41,68.5,260],[41.2,68.2,250],[40.9,69,300],[38.1,64.8,260],[37.5,65.5,350],[36.8,66,350],[36.6,67.5,400],[36.8,68.5,500],[37,70,1500],[38,70,2500],[38.5,71.5,4200],[38,72.5,4600],[37,72,4000],[35.8,69.5,3300],[36,71,3500],[35.5,67,1800],[36.7,64.5,400],[36,62.5,700],[38,58.8,350],[38.5,60.5,170],[37.3,60,900],[39.5,59,130],[39.2,61.5,150],[45,63,100],[45.2,66,130],[44.5,68.5,200],[43.5,70.5,700],[42.5,70,1200],[42.6,72.5,2500],[42,74,3500],[41,74,3000],[43.3,73,1500],[44,72,900],[43,66,200],[42.7,67.5,260],[41.7,66.5,300],[40.2,60.3,100],[43.5,64,110],[44.8,60,80],[39,72.8,3800]];
const HYPS = [[0,[198,222,196]],[120,[212,226,178]],[250,[226,224,168]],[500,[222,206,150]],[900,[206,182,128]],[1500,[184,152,112]],[2300,[160,128,100]],[3200,[170,156,148]],[4200,[214,210,206]],[5000,[246,246,248]]];
function elevAt(lat, lon){ let sw = 0, se = 0; for (const [a, o, e] of ANCH){ const dx = (lon - o) * MV.k, dy = lat - a, w = 1 / (dx * dx + dy * dy + .05); sw += w; se += w * e; } return se / sw; }
function hyps(e, dark){ let i = 1; while (i < HYPS.length - 1 && e > HYPS[i][0]) i++; const [e0, c0] = HYPS[i - 1], [e1, c1] = HYPS[i], t = Math.max(0, Math.min(1, (e - e0) / (e1 - e0))); return c0.map((v, j) => { const c = v + (c1[j] - v) * t; return dark ? c * .34 + [8, 20, 28][j] * .66 : c; }); }
function drawRelief(cv){
  const dark = S.theme === 'dark', gw = 420, gh = Math.round(gw * MV.H / MV.W), g = new Float32Array(gw * gh), R = rng(7), noise = [];
  for (let i = 0; i < 6; i++) noise.push([R() * 3, R() * 3, R() * 6.28]);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++){
    const lon = MV.x0 + x / (gw - 1) * (MV.x1 - MV.x0), lat = MV.y1 - y / (gh - 1) * (MV.y1 - MV.y0); let e = elevAt(lat, lon);
    let n = 0; noise.forEach(([fx, fy, ph], i) => n += Math.sin(lon * (fx + 1.5) * (i + 1) * .35 + lat * (fy + 1.5) * (i % 2 ? .5 : .3) + ph) / (i + 1)); g[y * gw + x] = Math.max(0, e + n * (14 + e * .03));
  }
  const off = document.createElement('canvas'); off.width = gw; off.height = gh; const oc = off.getContext('2d'), im = oc.createImageData(gw, gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++){
    const i = y * gw + x, dx = (g[y * gw + Math.min(gw - 1, x + 1)] - g[y * gw + Math.max(0, x - 1)]), dy = (g[Math.min(gh - 1, y + 1) * gw + x] - g[Math.max(0, y - 1) * gw + x]);
    const sh = Math.max(-.45, Math.min(.45, (-dx - dy) / 520)), c = hyps(g[i], dark);
    im.data[i * 4] = Math.max(0, Math.min(255, c[0] * (1 + sh))); im.data[i * 4 + 1] = Math.max(0, Math.min(255, c[1] * (1 + sh))); im.data[i * 4 + 2] = Math.max(0, Math.min(255, c[2] * (1 + sh))); im.data[i * 4 + 3] = 255;
  }
  oc.putImageData(im, 0, 0);
  cv.width = MV.W * 2; cv.height = MV.H * 2; const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(off, 0, 0, cv.width, cv.height);
  const sx = cv.width / (gw - 1), sy = cv.height / (gh - 1);
  const seg = (level) => { ctx.beginPath(); for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++){
    const v0 = g[y * gw + x], v1 = g[y * gw + x + 1], v2 = g[(y + 1) * gw + x + 1], v3 = g[(y + 1) * gw + x], idx = (v0 > level ? 8 : 0) | (v1 > level ? 4 : 0) | (v2 > level ? 2 : 0) | (v3 > level ? 1 : 0);
    if (idx === 0 || idx === 15) continue; const t = (a, b) => (level - a) / (b - a);
    const T = [x + t(v0, v1), y], Rr = [x + 1, y + t(v1, v2)], B = [x + t(v3, v2), y + 1], L = [x, y + t(v0, v3)];
    const S = {1:[L,B], 2:[B,Rr], 3:[L,Rr], 4:[T,Rr], 5:[T,L,B,Rr], 6:[T,B], 7:[T,L], 8:[T,L], 9:[T,B], 10:[T,Rr,L,B], 11:[T,Rr], 12:[L,Rr], 13:[B,Rr], 14:[L,B]}[idx];
    for (let i = 0; i < S.length; i += 2){ ctx.moveTo(S[i][0] * sx, S[i][1] * sy); ctx.lineTo(S[i + 1][0] * sx, S[i + 1][1] * sy); } } ctx.stroke(); };
  ctx.lineWidth = 1; ctx.strokeStyle = dark ? 'rgba(160,200,210,.14)' : 'rgba(90,60,30,.16)'; for (let l = 250; l < 5000; l += 250) if (l % 1000) seg(l);
  ctx.lineWidth = 1.6; ctx.strokeStyle = dark ? 'rgba(170,210,220,.3)' : 'rgba(90,60,30,.34)'; for (let l = 1000; l < 5000; l += 1000) seg(l);
}

/* ---------- colour scales ---------- */
const RAMP = [[215,240,234], [127,211,194], [242,207,107], [239,138,76], [209,67,63]], DIV = [[47,123,216], [230,238,242], [209,67,63]];
const lerpC = (st, t) => { t = Math.max(0, Math.min(1, t)); const p = t * (st.length - 1), i = Math.min(st.length - 2, Math.floor(p)), f = p - i; return 'rgb(' + st[i].map((v, j) => Math.round(v + (st[i + 1][j] - v) * f)).join(',') + ')'; };
const mvalue = (agg, rid, w) => { const a = agg[rid], r = regionById(rid), c = a.cases[w]; if (MAP.metric === 'cases') return c; if (MAP.metric === 'per100k') return c / r.pop * 100; if (MAP.metric === 'signal') return a.sig[w]; const prev = a.cases.slice(Math.max(0, w - 4), w); const m = prev.length ? prev.reduce((x, y) => x + y, 0) / prev.length : 0; return m > 0 ? (c / m - 1) * 100 : 0; };
function scaleFor(agg){
  if (MAP.metric === 'change') return {lo: -100, hi: 100, col: v => lerpC(DIV, (v + 100) / 200), fmt: v => (v > 0 ? '+' : '') + fmt(v, 0) + '%'};
  if (MAP.metric === 'signal'){ let mx = 1; Object.values(agg).forEach(a => mx = Math.max(mx, ...a.sig)); return {lo: 0, hi: mx, col: v => v === 0 ? 'rgb(223,232,236)' : lerpC(RAMP.slice(2), v / mx), fmt: v => fmt(v, 0)}; }
  const vals = []; for (const r of GEO.regions) for (let w = 0; w < WEEKS; w++) vals.push(mvalue(agg, r.id, w)); vals.sort((a, b) => a - b); const hi = Math.max(1e-6, vals[Math.floor(vals.length * .97)]), lo = Math.min(hi * .9, vals[Math.floor(vals.length * .03)]);
  return {lo, hi, col: v => lerpC(RAMP, (v - lo) / (hi - lo || 1)), fmt: v => fmt(v, MAP.metric === 'per100k' ? 1 : 0)};
}
const SEVC = ratio => ratio >= 2.5 ? 'crit' : ratio >= 1.5 ? 'high' : 'mid';

/* ---------- geometry helpers ---------- */
const ringPath = ring => 'M' + ring.map(([lo, la]) => MV.px(lo).toFixed(1) + ' ' + MV.py(la).toFixed(1)).join('L') + 'Z';
const linePath = l => 'M' + l.map(([lo, la]) => MV.px(lo).toFixed(1) + ' ' + MV.py(la).toFixed(1)).join('L');
function centroid(rings){ let best = rings[0], ba = 0; rings.forEach(r => { const a = Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2; if (a > ba){ ba = a; best = r; } });
  let A = 0, cx = 0, cy = 0; best.forEach((p, i) => { const q = best[(i + 1) % best.length], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; }); A /= 2; return [cx / (6 * A), cy / (6 * A)]; }
const CEN = Object.fromEntries(GEO.regions.map(r => [r.id, (() => { const [lo, la] = centroid(r.rings); return [MV.px(lo), MV.py(la)]; })()]));
CEN.TK = [MV.px(69.28), MV.py(41.33)]; CEN.TO = [MV.px(69.95), MV.py(41.1)];

/* ---------- page ---------- */
function pageMap(){
  buildMapData(); const root = h('div'), MAPREF = {};
  const catOpts = [['inf', T('Все инфекционные', 'Барча юқумли'), '#14b8a6'], ...Object.keys(CAT_COLOR).map(c => [c, catLabel(c), CAT_COLOR[c]])];
  const chipsEl = h('div.chips'), profSel = h('select.inp', {style:{width:'auto',minWidth:'220px'}, 'aria-label': T('Заболевание', 'Касаллик'), onchange: e => { MAP.prof = e.target.value; update(true); }});
  const metricSeg = h('div.seg2', [['per100k', T('На 100 тыс.', '100 минг ҳисобида')], ['cases', T('Случаи', 'Ҳолатлар')], ['change', T('Динамика', 'Динамика')], ['signal', T('Сигналы', 'Сигналлар')]].map(([k, l]) => h('button', {'data-m': k, onclick: () => { MAP.metric = k; update(); }}, l)));
  const layerEl = h('div.chips'), tip = h('div.tip'), vp = h('div.mapvp'), stage = h('div.stage'), cv = h('canvas.relief');
  const nat = h('div.grid.g4'), kp = {};
  [['cases', T('Случаи за неделю', 'Ҳафталик ҳолатлар'), ''], ['rate', T('На 100 тыс. (нед.)', '100 минг ҳисобида (ҳафта)'), 'ind'], ['regs', T('Регионов с сигналом', 'Сигналли ҳудудлар'), 'warn'], ['sigs', T('Активных сигналов', 'Фаол сигналлар'), 'bad']].forEach(([k, l, t]) => { kp[k] = {v: h('div.val', '—'), d: h('div.det')}; nat.append(h('div.card.kpi' + (t ? '.' + t : ''), h('div.lbl', l), kp[k].v, kp[k].d)); });
  /* SVG */
  const nb = {Kazakhstan:[T('Казахстан', 'Қозоғистон'), 64.8, 45.35], Kyrgyzstan:[T('Кыргызстан', 'Қирғизистон'), 72.6, 42.6], Tajikistan:[T('Таджикистан', 'Тожикистон'), 70.9, 38.3], Turkmenistan:[T('Туркменистан', 'Туркманистон'), 59.2, 38.4], Afghanistan:[T('Афганистан', 'Афғонистон'), 66.8, 37.25]};
  const uzAll = GEO.regions.flatMap(r => r.rings.map(ringPath)).join('');
  let svg = `<svg class="mapsvg" viewBox="0 0 ${MV.W} ${MV.H}" role="img" aria-label="${esc(T('Карта Узбекистана по регионам', 'Ўзбекистон ҳудудлари харитаси'))}"><defs><filter id="rshadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity=".45"/></filter></defs>`;
  svg += `<g class="nbr">` + Object.entries(GEO.neighbors).map(([n, rs]) => rs.map(r => `<path d="${ringPath(r)}"/>`).join('')).join('') + `</g>`;
  svg += `<path class="dim" fill-rule="evenodd" d="M-5 -5H${MV.W + 5}V${MV.H + 5}H-5Z${uzAll}"/>`;
  svg += `<g class="water">` + GEO.lakes.map(l => `<path class="lake" d="${ringPath(l.r)}"/>`).join('') + GEO.rivers.map(r => `<path class="river" d="${linePath(r.l)}"/>`).join('') + `</g>`;
  svg += `<g class="regs">` + GEO.regions.map((r, i) => `<path class="rg" style="--i:${i}" data-id="${r.id}" d="${r.rings.map(ringPath).join('')}"/>`).join('') + `</g>`;
  svg += `<g class="labels">` + Object.entries(nb).filter(([, v]) => MV.py(v[2]) < MV.H - 6).map(([, v]) => `<text class="cn" x="${MV.px(v[1])}" y="${MV.py(v[2])}" text-anchor="middle">${esc(v[0])}</text>`).join('') + GEO.regions.map(r => `<text class="rl${['TK','AN','NG','FA','SI'].includes(r.id) ? ' sm' : ''}" x="${CEN[r.id][0]}" y="${CEN[r.id][1] + (r.id === 'TK' ? 15 : 4)}" text-anchor="middle">${esc(rshort(r))}</text>`).join('') + GEO.cities.filter(c => c[0] !== 'Ташкент').map(c => `<g class="city"><circle cx="${MV.px(c[2])}" cy="${MV.py(c[3])}" r="2.2"/></g>`).join('') + `<g class="city cap"><rect x="${MV.px(69.24) - 3}" y="${MV.py(41.3) - 3}" width="6" height="6" transform="rotate(45 ${MV.px(69.24)} ${MV.py(41.3)})"/></g></g>`;
  svg += `<g class="beacons"></g>`;
  const kmpx = 200 * MV.sc / 111.32; svg += `<g class="sbar" transform="translate(${MV.W - kmpx - 24} ${MV.H - 24})"><path d="M0 0V6H${kmpx}V0M${kmpx / 2} 3V6" /><text x="0" y="-5">0</text><text x="${kmpx}" y="-5" text-anchor="end">200 ${T('км', 'км')}</text></g></svg>`;
  stage.innerHTML = svg; stage.prepend(cv); vp.append(stage);
  const legend = h('div.maplegend'), compass = h('div.compass', {html: '<svg viewBox="0 0 40 40"><path d="M20 3l5 17-5-3-5 3z" fill="var(--red)"/><path d="M20 37l-5-17 5 3 5-3z" fill="var(--muted)"/><text x="20" y="1" text-anchor="middle" font-size="7" fill="var(--ink)">N</text></svg>'});
  const zoomBtns = h('div.zoombtns', ['+', '−', '⟲'].map((s, i) => h('button.iconbtn', {'aria-label': ['zoom in', 'zoom out', 'reset'][i], onclick: () => zoomBy(i === 0 ? 1.4 : i === 1 ? 1 / 1.4 : 0)}, s)));
  const badge = h('div.synth', {title: T('Значения по регионам сгенерированы для демонстрации. Реальных данных эпиднадзора нет.', 'Ҳудудлар қийматлари намойиш учун яратилган. Ҳақиқий назорат маълумотлари йўқ.')}, h('span.pulse'), T('СИНТЕТИЧЕСКИЕ ДАННЫЕ · демонстрация', 'СИНТЕТИК МАЪЛУМОТЛАР · намойиш'));
  vp.append(legend, compass, zoomBtns, badge, tip);
  /* time controls */
  const slider = h('input.range', {type:'range', min:0, max:WEEKS - 1, value:MAP.w, 'aria-label': T('Неделя', 'Ҳафта'), oninput: e => { MAP.w = +e.target.value; refresh(); }});
  const playBtn = h('button.btn.pri', {onclick: togglePlay}, ic('play'), h('span', T('Проиграть год', 'Йилни ўйнатиш')));
  const speedSeg = h('div.seg2', [1, 2, 4].map(s => h('button' + (MAP.speed === s ? '.on' : ''), {onclick: ev => { MAP.speed = s; $$('button', speedSeg).forEach(b => b.classList.remove('on')); ev.currentTarget.classList.add('on'); if (MAP.play){ stopPlay(); startPlay(); } }}, s + '×')));
  const wlabel = h('b.num'), strip = h('div.strip');
  /* side panels */
  const rank = h('div.rank'), feed = h('div.feed'), detail = h('div');
  const mapCard = h('section.card#mapcard', {style:{padding:'14px'}}, h('div.row.spread', {style:{marginBottom:'10px'}}, h('div.row', playBtn, speedSeg), h('div.row', wlabel)), vp, h('div', {style:{marginTop:'10px'}}, slider, strip));
  root.append(note(T('Границы — Natural Earth (общественное достояние). Рельеф схематичный: интерполяция по опорным высотам, не цифровая модель высот. Значения по регионам СИНТЕТИЧЕСКИЕ — карта показывает возможности интерфейса, а не реальную ситуацию.', 'Чегаралар — Natural Earth (жамоат мулки). Рельеф схематик: таянч balandliklar бўйича интерполяция, рақамли баландлик модели эмас. Ҳудудлар қийматлари СИНТЕТИК — харита интерфейс имкониятларини кўрсатади, ҳақиқий вазиятни эмас.'.replace('таянч balandliklar', 'таянч баландликлар'))));
  root.append(h('div.card.flat', {style:{margin:'14px 0 16px', padding:'14px 16px'}}, h('div.small.muted', {style:{marginBottom:'8px',fontWeight:700}}, T('КАТЕГОРИЯ', 'ТОИФА')), chipsEl, h('div.row', {style:{marginTop:'14px'}}, h('label.row', {style:{gap:'8px'}}, h('b.small', T('Заболевание', 'Касаллик')), profSel), h('label.row', {style:{gap:'8px'}}, h('b.small', T('Показатель', 'Кўрсаткич')), metricSeg), h('div', {style:{flex:1}}), layerEl)));
  root.append(nat, h('div.grid.g21.mapgrid', mapCard, h('div.stack', card(T('Рейтинг регионов', 'Ҳудудлар рейтинги'), '', rank), card(T('Сигналы сейчас', 'Ҳозирги сигналлар'), T('Превышение порога «среднее 8 нед. + 3 SD», мин. 4 случая и ≥125% порога', '«8 ҳафта ўртачаси + 3 SD» чегарасидан ошиш, камида 4 ҳолат ва чегаранинг ≥125%и'), feed))), detail);

  /* ----- updates ----- */
  let agg, scale, regEls = {}, rowEls = {};
  const catSigs = () => { const out = {}, ps = REG.profiles; for (const p of ps) for (const r of GEO.regions) if (MD[p.id + '|' + r.id].sig[MAP.w]){ const k = NONINF.has(p.category) ? p.category : p.category; out[k] = (out[k] || 0) + 1; out.inf = (out.inf || 0) + (NONINF.has(p.category) ? 0 : 1); } return out; };
  function drawChips(){
    const cs = catSigs(); chipsEl.replaceChildren(...catOpts.map(([k, l, c]) => h('button.chip' + (MAP.cat === k ? '.on' : ''), {onclick: () => { MAP.cat = k; MAP.prof = ''; update(true); }}, h('i.cat-dot', {style:{background: c, marginRight:'7px'}}), l, cs[k] ? h('span.cbadge', cs[k]) : null)));
    profSel.replaceChildren(h('option', {value:''}, T('Все в категории', 'Тоифадаги барчаси')), ...REG.profiles.filter(p => MAP.cat === 'inf' ? !NONINF.has(p.category) : p.category === MAP.cat).map(p => h('option', {value: p.id, selected: MAP.prof === p.id}, pname(p))));
    layerEl.replaceChildren(...[['relief', T('Рельеф', 'Рельеф')], ['water', T('Реки и озёра', 'Дарё ва кўллар')], ['labels', T('Подписи', 'Ёзувлар')], ['beacons', T('Мигалки', 'Чироқлар')], ['only', T('Только сигналы', 'Фақат сигналлар')]].map(([k, l]) => h('button.chip' + (MAP.layers[k] ? '.on' : ''), {role:'switch', 'aria-checked': MAP.layers[k], onclick: () => { MAP.layers[k] = !MAP.layers[k]; applyLayers(); drawChips(); }}, l)));
    $$('button', metricSeg).forEach(b => b.classList.toggle('on', b.dataset.m === MAP.metric));
  }
  function applyLayers(){ vp.classList.toggle('no-relief', !MAP.layers.relief); vp.classList.toggle('no-water', !MAP.layers.water); vp.classList.toggle('no-labels', !MAP.layers.labels); vp.classList.toggle('no-bcn', !MAP.layers.beacons); vp.classList.toggle('only', MAP.layers.only); }
  function update(recompute){ if (recompute !== undefined || !agg){ agg = aggregate(); scale = scaleFor(agg); } drawChips(); refresh(); if (MAP.sel) renderDetail(); }
  function drawLegend(){
    const grad = MAP.metric === 'change' ? DIV : MAP.metric === 'signal' ? RAMP.slice(2) : RAMP, css = 'linear-gradient(90deg,' + grad.map(c => `rgb(${c})`).join(',') + ')';
    const name = {per100k: T('случаев на 100 тыс. в неделю', 'ҳафтасига 100 минг аҳолига'), cases: T('случаев в неделю', 'ҳафтасига ҳолат'), change: T('изменение к среднему 4 нед.', '4 ҳафта ўртачасига нисбатан ўзгариш'), signal: T('сигналов (болезней)', 'сигналлар (касалликлар)')}[MAP.metric];
    legend.replaceChildren(h('div.small', {style:{fontWeight:700}}, name), h('div.grad', {style:{background: css}}), h('div.row.spread.small', h('span', scale.fmt(scale.lo)), h('span', scale.fmt(scale.hi) + (MAP.metric === 'change' || MAP.metric === 'signal' ? '' : '+'))),
      h('div.small.muted', h('span.beacon-demo.mid'), T('сигнал ', 'сигнал '), h('span.beacon-demo.high'), T('выше ', 'юқори '), h('span.beacon-demo.crit'), T('критично', 'жиддий')));
  }
  function refresh(){
    const w = MAP.w, ts = GEO.regions.reduce((s, r) => s + agg[r.id].cases[w], 0), pop = GEO.regions.reduce((s, r) => s + r.pop, 0), sigR = GEO.regions.filter(r => agg[r.id].sig[w] > 0), sigN = GEO.regions.reduce((s, r) => s + agg[r.id].sig[w], 0);
    slider.value = w; wlabel.textContent = T('Неделя с ', 'Ҳафта: ') + wdate(w) + ' · ' + (w + 1) + '/' + WEEKS;
    const prevTs = w ? GEO.regions.reduce((s, r) => s + agg[r.id].cases[w - 1], 0) : ts, dlt = prevTs ? (ts / prevTs - 1) * 100 : 0;
    kp.cases.v.textContent = fmt(ts, 0); kp.cases.d.textContent = (dlt >= 0 ? '▲ +' : '▼ ') + fmt(dlt, 1) + '% ' + T('к пред. неделе', 'олдинги ҳафтага'); kp.rate.v.textContent = fmt(ts / pop * 100, 1); kp.rate.d.textContent = T('по ~', '~') + fmt(pop / 1000, 1) + T(' млн жителей (прибл.)', ' млн аҳоли (тахм.)'); kp.regs.v.textContent = sigR.length + ' / 14'; kp.regs.d.textContent = sigR.map(r => rshort(r)).slice(0, 3).join(', ') || T('сигналов нет', 'сигналлар йўқ'); kp.sigs.v.textContent = sigN; kp.sigs.d.textContent = T('пары «регион × болезнь»', '«ҳудуд × касаллик» жуфтлари');
    for (const r of GEO.regions){ const el = regEls[r.id] || (regEls[r.id] = $(`.rg[data-id="${r.id}"]`, stage)); el.style.fill = scale.col(mvalue(agg, r.id, w)); el.classList.toggle('hasig', agg[r.id].sig[w] > 0); el.classList.toggle('sel', MAP.sel === r.id); }
    drawLegend(); drawBeacons(); drawRank(); drawFeed(); drawStrip(); drawChipsBadges();
  }
  function drawChipsBadges(){ const cs = catSigs(); $$('.chip', chipsEl).forEach((c, i) => { const k = catOpts[i][0], b = $('.cbadge', c); if (cs[k]){ if (b) b.textContent = cs[k]; else c.append(h('span.cbadge', cs[k])); } else if (b) b.remove(); }); }
  function drawBeacons(){
    const g = $('.beacons', stage); g.replaceChildren(); let n = 0;
    for (const r of GEO.regions){ const a = agg[r.id], k = a.sig[MAP.w]; if (!k) continue; const sev = SEVC(a.ratio[MAP.w]), [cx, cy] = CEN[r.id];
      const grp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); grp.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`); grp.dataset.id = r.id;
      grp.innerHTML = `<g class="bcn ${sev}" style="--d:${(n++ % 5) * .23}s"><circle class="rip r1" r="14"/><circle class="rip r2" r="14"/><circle class="core" r="10"/><text y="4.6" text-anchor="middle">${k > 1 ? k : ''}</text></g>`;
      g.append(grp); }
  }
  function drawRank(){
    const rows = GEO.regions.map(r => ({r, v: mvalue(agg, r.id, MAP.w)})).sort((a, b) => b.v - a.v), mx = Math.max(1e-6, ...rows.map(x => Math.abs(x.v)));
    if (!rank.children.length){ rank.style.height = rows.length * 38 + 'px'; GEO.regions.forEach(r => { const row = h('button.rrow', {onclick: () => selectRegion(r.id), onpointerenter: () => hoverRegion(r.id, true), onpointerleave: () => hoverRegion(r.id, false)}, h('span.rk'), h('span.rn', rshort(r)), h('span.rbar', h('i')), h('b.rv.num'), h('span.sd')); rowEls[r.id] = row; rank.append(row); }); }
    rows.forEach(({r, v}, i) => { const row = rowEls[r.id]; row.style.transform = `translateY(${i * 38}px)`; $('.rk', row).textContent = i + 1; const bar = $('.rbar i', row); bar.style.width = Math.max(2, Math.abs(v) / mx * 100) + '%'; bar.style.background = scale.col(v); $('.rv', row).textContent = scale.fmt(v); $('.sd', row).className = 'sd' + (agg[r.id].sig[MAP.w] ? ' ' + SEVC(agg[r.id].ratio[MAP.w]) : ''); row.classList.toggle('sel', MAP.sel === r.id); });
  }
  function drawFeed(){
    const items = []; for (const r of GEO.regions){ const a = agg[r.id]; a.who[MAP.w].forEach(pid => { const d = MD[pid + '|' + r.id], p = profileById(pid); items.push({r, p, c: d.cases[MAP.w], t: d.thr[MAP.w], ratio: d.cases[MAP.w] / Math.max(d.thr[MAP.w], 1)}); }); }
    items.sort((a, b) => b.ratio - a.ratio); feed.replaceChildren(...(items.length ? items.slice(0, 40).map(x => h('button.fitem', {onclick: () => selectRegion(x.r.id)}, h('span.sd.' + SEVC(x.ratio)), h('div', h('b', pname(x.p)), h('div.small.muted', `${rshort(x.r)} · ${fmt(x.c, 0)} ${T('сл.', 'ҳол.')} · ${T('порог', 'чегара')} ${fmt(x.t, 1)}`)), pill('×' + fmt(x.ratio, 1), SEVC(x.ratio) === 'crit' ? 'bad' : 'warn'))) : [h('div.empty', {style:{padding:'20px 0'}}, T('На выбранной неделе сигналов нет', 'Танланган ҳафтада сигналлар йўқ'))]));
  }
  function drawStrip(){
    const tot = Array.from({length: WEEKS}, (_, w) => GEO.regions.reduce((s, r) => s + agg[r.id].sig[w], 0)), mx = Math.max(1, ...tot), bw = 100 / WEEKS;
    strip.innerHTML = `<svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">` + tot.map((v, w) => `<rect x="${w * bw + .08}" y="${14 - 1 - v / mx * 12}" width="${bw - .16}" height="${1 + v / mx * 12}" class="${w === MAP.w ? 'cur' : ''}"/>`).join('') + `</svg><div class="small muted">${T('сигналов по неделям (все регионы) — нажмите, чтобы перейти', 'ҳафталар бўйича сигналлар (барча ҳудудлар) — ўтиш учун босинг')}</div>`;
    $('svg', strip).onclick = e => { const r = e.currentTarget.getBoundingClientRect(); MAP.w = Math.max(0, Math.min(WEEKS - 1, Math.floor((e.clientX - r.left) / r.width * WEEKS))); refresh(); };
  }
  function renderDetail(){
    const r = regionById(MAP.sel); if (!r){ detail.replaceChildren(); return; } const a = agg[r.id], w = MAP.w, ps = selProfiles();
    const cats = Object.keys(CAT_COLOR).map(c => { let v = 0, s = 0; REG.profiles.filter(p => p.category === c).forEach(p => { const d = MD[p.id + '|' + r.id]; v += d.cases[w]; if (d.sig[w]) s++; }); return {c, v: v / r.pop * 100, s}; }).sort((x, y) => y.v - x.v), mx = Math.max(...cats.map(x => x.v), 1e-6);
    const chart = timeChart({labels: Array.from({length: WEEKS}, (_, i) => wdate(i).slice(2)), ticks: 7, h: 250, aria: rname(r), bars:{values: a.cases, colors: a.cases.map((_, i) => a.sig[i] ? 'var(--amber)' : 'var(--chart-a)'), name: T('Случаи', 'Ҳолатлар')}, lines: [{name: T('Среднее 4 нед.', '4 ҳафта ўртачаси'), values: a.cases.map((_, i) => i < 4 ? null : a.cases.slice(i - 4, i).reduce((x, y) => x + y, 0) / 4), color:'b', tip:'#aab4ff', d:1}, ...(a.thr[0] !== null || a.thr.some(v => v !== null) ? [{name: T('Порог', 'Чегара'), values: a.thr, color:'d', dash:true, tip:'#ff9b95', d:1, w:1.6}] : [])], vline: w, extra: i => a.who[i].length ? `<br>${T('сигналы', 'сигналлар')}: ${a.who[i].slice(0, 3).map(id => pname(profileById(id))).join(', ')}` : ''});
    detail.replaceChildren(h('section.card.reveal.in', {style:{marginTop:'16px', animation:'viewIn .45s var(--ease)'}}, h('div.row.spread', h('div', h('h2', rname(r)), h('p.sub', T(`≈ ${fmt(r.pop / 1000, 2)} млн жителей (прибл.) · синтетические данные`, `≈ ${fmt(r.pop / 1000, 2)} млн аҳоли (тахм.) · синтетик маълумот`))), h('div.row', h('button.btn.sm', {onclick: () => sendToAnalysis(r, a)}, ic('arrow'), T('Отправить ряд в анализ', 'Қаторни таҳлилга юбориш')), h('button.btn.sm.ghost', {onclick: () => { MAP.sel = null; update(); }}, ic('close'), T('Закрыть', 'Ёпиш')))),
      h('div.grid.g4', {style:{margin:'8px 0'}}, [[T('Случаи', 'Ҳолатлар'), fmt(a.cases[w], 0), ''], [T('На 100 тыс.', '100 минг ҳисобида'), fmt(a.cases[w] / r.pop * 100, 2), 'ind'], [T('Динамика к 4 нед.', '4 ҳафтага нисбатан'), fmt(mvalue(agg, r.id, w) * 0 + (MAP.metric === 'change' ? mvalue(agg, r.id, w) : (() => { const p = a.cases.slice(Math.max(0, w - 4), w), m = p.reduce((x, y) => x + y, 0) / (p.length || 1); return m ? (a.cases[w] / m - 1) * 100 : 0; })()), 0) + '%', 'warn'], [T('Сигналы', 'Сигналлар'), a.sig[w], a.sig[w] ? 'bad' : 'good']].map(([l, v, t]) => h('div.card.flat.kpi' + (t ? '.' + t : ''), {style:{padding:'12px 14px'}}, h('div.lbl', l), h('div.val', {style:{fontSize:'24px'}}, v)))),
      h('div.grid.g21', {style:{marginBottom:0}}, h('div', h('b.small', T('Динамика за 52 недели · выбранный фильтр', '52 ҳафта динамикаси · танланган фильтр')), chart), h('div', h('b.small', T('Структура по категориям (на 100 тыс., эта неделя)', 'Тоифалар таркиби (100 минг ҳисобида, шу ҳафта)')), h('div.stack', {style:{gap:'7px',marginTop:'8px'}}, cats.map(x => h('button.crow', {onclick: () => { MAP.cat = x.c; MAP.prof = ''; update(true); }, title: T('Применить фильтр', 'Фильтрни қўллаш')}, h('i.cat-dot', {style:{background: CAT_COLOR[x.c]}}), h('span.cn2', catLabel(x.c)), h('span.cbar', h('i', {style:{width: x.v / mx * 100 + '%', background: CAT_COLOR[x.c]}})), h('b.num', fmt(x.v, 1)), x.s ? h('span.sd.mid') : null)))))));
  }
  function sendToAnalysis(r, a){ const wb = S.wb; wb.type = 'weekly'; wb.text = 'date,cases\n' + a.cases.map((c, i) => wdate(i) + ',' + c).join('\n'); wb.fileName = ''; wb.fileSha = ''; wb.consent = false; wb.profile = MAP.prof || ''; wb.ctx = {territory: rname(r), period: wdate(0) + ' — ' + wdate(WEEKS - 1), population: '≈ ' + fmt(r.pop / 1000, 2) + T(' млн (прибл.)', ' млн (тахм.)'), source: T('Синтетические данные (карта)', 'Синтетик маълумотлар (харита)')}; wb.step = 2; wb.report = null; go('upload'); toast(T('Ряд передан в «Загрузку и анализ» — подтвердите согласие и запустите расчёт', '«Юклаш ва таҳлил»га узатилди — розиликни тасдиқланг ва ҳисобни ишга туширинг')); }
  function selectRegion(id){ MAP.sel = MAP.sel === id ? null : id; update(); if (MAP.sel) setTimeout(() => detail.firstChild?.scrollIntoView({behavior: reduced() ? 'auto' : 'smooth', block:'nearest'}), 60); }
  function hoverRegion(id, on){ const el = regEls[id] || $(`.rg[data-id="${id}"]`, stage); el.classList.toggle('hov', on); if (on) el.parentNode.append(el); }
  /* tooltip + click */
  const showTip = (e, id) => { const r = regionById(id), a = agg[id], w = MAP.w, rc = vp.getBoundingClientRect(); const names = a.who[w].slice(0, 3).map(p => pname(profileById(p))); tip.innerHTML = `<b>${esc(rname(r))}</b><br>${scale.fmt(mvalue(agg, id, w))} · ${fmt(a.cases[w], 0)} ${T('случаев', 'ҳолат')}<br>${a.sig[w] ? `<span style="color:#ffb454">⚠ ${T('сигналов', 'сигнал')}: ${a.sig[w]}</span>${names.length ? '<br>' + esc(names.join(', ')) : ''}` : T('сигналов нет', 'сигнал йўқ')}`; tip.style.left = Math.min(rc.width - 90, Math.max(90, e.clientX - rc.left)) + 'px'; tip.style.top = Math.max(60, e.clientY - rc.top - 6) + 'px'; tip.classList.add('show'); };
  let drag = null, moved = 0;
  vp.addEventListener('pointermove', e => { if (drag){ moved = Math.max(moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (moved > 4){ MAP.tx = drag.tx + e.clientX - drag.x; MAP.ty = drag.ty + e.clientY - drag.y; clampPan(); applyT(); tip.classList.remove('show'); return; } } const t = e.target.closest?.('.rg, .bcn'); const id = t?.dataset?.id || t?.closest?.('[data-id]')?.dataset?.id; if (id && !drag){ showTip(e, id); if (!MAP.hovId || MAP.hovId !== id){ if (MAP.hovId) hoverRegion(MAP.hovId, false); MAP.hovId = id; hoverRegion(id, true); } } else if (!id){ tip.classList.remove('show'); if (MAP.hovId){ hoverRegion(MAP.hovId, false); MAP.hovId = null; } } });
  vp.addEventListener('pointerleave', () => { tip.classList.remove('show'); if (MAP.hovId){ hoverRegion(MAP.hovId, false); MAP.hovId = null; } });
  vp.addEventListener('pointerdown', e => { if (e.target.closest('.zoombtns')) return; drag = {x: e.clientX, y: e.clientY, tx: MAP.tx, ty: MAP.ty}; moved = 0; vp.classList.add('grab'); });
  window.addEventListener('pointerup', e => { if (!drag) return; const wasClick = moved < 5; drag = null; vp.classList.remove('grab'); if (wasClick && vp.contains(e.target)){ const t = e.target.closest?.('[data-id]'); if (t) selectRegion(t.dataset.id); } });
  vp.addEventListener('wheel', e => { e.preventDefault(); const rc = vp.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - rc.left, e.clientY - rc.top); }, {passive: false});
  const clampPan = () => { const rc = vp.getBoundingClientRect(); MAP.tx = Math.min(rc.width * .6, Math.max(-(rc.width * MAP.z - rc.width * .4), MAP.tx)); MAP.ty = Math.min(rc.height * .6, Math.max(-(rc.height * MAP.z - rc.height * .4), MAP.ty)); };
  const applyT = () => { stage.style.transform = `translate(${MAP.tx}px,${MAP.ty}px) scale(${MAP.z})`; stage.style.setProperty('--z', MAP.z); vp.classList.toggle('zoomed', MAP.z >= 2.2); };
  function zoomAt(f, px, py){ const nz = Math.max(1, Math.min(6, MAP.z * f)), k = nz / MAP.z; MAP.tx = px - (px - MAP.tx) * k; MAP.ty = py - (py - MAP.ty) * k; MAP.z = nz; if (nz === 1){ MAP.tx = 0; MAP.ty = 0; } clampPan(); applyT(); }
  function zoomBy(f){ const rc = vp.getBoundingClientRect(); if (!f){ MAP.z = 1; MAP.tx = 0; MAP.ty = 0; applyT(); } else zoomAt(f, rc.width / 2, rc.height / 2); }
  /* play */
  function startPlay(){ MAP.play = true; playBtn.querySelector('span:last-child').textContent = T('Пауза', 'Тўхтатиш'); if (MAP.w >= WEEKS - 1) MAP.w = 0; MAP.tm = setInterval(() => { if (!mapCard.isConnected){ clearInterval(MAP.tm); MAP.play = false; return; } MAP.w++; if (MAP.w >= WEEKS - 1){ MAP.w = WEEKS - 1; stopPlay(); } refresh(); if (MAP.sel) renderDetail(); }, 750 / MAP.speed); }
  function stopPlay(){ MAP.play = false; clearInterval(MAP.tm); const s = playBtn.querySelector('span:last-child'); if (s) s.textContent = T('Проиграть год', 'Йилни ўйнатиш'); }
  function togglePlay(){ MAP.play ? stopPlay() : startPlay(); }
  /* boot */
  requestAnimationFrame(() => { drawRelief(cv); applyLayers(); applyT(); });
  if (MAP.play){ stopPlay(); }
  update(true);
  return root;
}
