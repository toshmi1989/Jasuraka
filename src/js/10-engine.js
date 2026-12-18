/* ===== Calculation engine (pure functions; also loaded by tests/engine.test.js) =====
   Formulas are ported from EpiNexPH AI v0.9 RC13 so results match the manual's control values. */
const METHODS = {
  weekly:     {cols:['date','cases'],                       sample:'date,cases\n2026-01-05,12\n2026-01-12,14\n2026-01-19,11\n2026-01-26,13\n2026-02-02,15\n2026-02-09,12\n2026-02-16,14\n2026-02-23,13\n2026-03-02,30'},
  amr:        {cols:['group','positive','tested'],          sample:'group,positive,tested\nA,12,100\nB,25,100'},
  cohort:     {cols:['group','a','b','c','d'],              sample:'group,a,b,c,d\nExposure,30,70,15,85'},
  diagnostic: {cols:['group','a','b','c','d'],              sample:'group,a,b,c,d\nTest,80,10,20,90'},
  standard:   {cols:['group','a','b','c','d','weight'],     sample:'group,a,b,c,d,weight\nYoung,10,90,5,95,0.6\nOlder,30,70,20,80,0.4'}
};

function parseCSV(text){
  text = String(text).replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = first.includes(';') ? ';' : ',';
  const rows = []; let row = [], v = '', state = 'start';
  const cell = () => { row.push(v.trim()); v = ''; state = 'start'; };
  const finish = () => { cell(); if (row.some(Boolean) || row.length > 1) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (state === 'quoted'){ if (c === '"'){ if (text[i+1] === '"'){ v += '"'; i++; } else state = 'closed'; } else v += c; continue; }
    if (c === sep){ cell(); continue; }
    if (c === '\n' || c === '\r'){ if (c === '\r' && text[i+1] === '\n') i++; finish(); continue; }
    if (state === 'closed'){ if (c === ' ' || c === '\t') continue; throw new Error('quote'); }
    if (c === '"'){ if (state === 'start' && v.trim() === ''){ v = ''; state = 'quoted'; continue; } throw new Error('quote'); }
    v += c; if (c !== ' ' && c !== '\t') state = 'unquoted';
  }
  if (state === 'quoted') throw new Error('quote-open');
  finish();
  const header = rows.shift() || [];
  return {header, rows};
}

/* Validation returns a list of issues {row, col, code, a, b} so the UI can highlight exact cells. */
function validate(type, header, rows){
  const spec = METHODS[type], issues = [];
  if (!rows.length) { issues.push({code:'empty'}); return {issues, clean:null}; }
  if (rows.length > 50000) issues.push({code:'toomany'});
  const hset = new Set(header);
  if (header.some(h => !h)) issues.push({code:'emptyhead'});
  if (hset.size !== header.length) issues.push({code:'duphead'});
  spec.cols.filter(c => !hset.has(c)).forEach(c => issues.push({code:'missingcol', a:c}));
  header.filter(h => h && !spec.cols.includes(h)).forEach(h => issues.push({code:'extracol', a:h}));
  rows.forEach((r, i) => { if (r.length !== header.length) issues.push({code:'rowlen', row:i}); });
  if (issues.length) return {issues, clean:null};
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  const intRe = /^\+?\d+$/, numRe = /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const clean = rows.map((r, i) => {
    const o = {};
    for (const k of spec.cols){
      const raw = (r[idx[k]] ?? '').trim();
      if (k === 'group' || k === 'date'){
        if (!raw || raw.length > 250 || /[\x00-\x1F\x7F]/.test(raw)) issues.push({code:'label', row:i, col:k});
        o[k] = raw; continue;
      }
      const isW = k === 'weight';
      const ok = isW ? numRe.test(raw.replace(',', '.')) : intRe.test(raw);
      const num = Number(isW ? raw.replace(',', '.') : raw);
      if (!ok || !Number.isFinite(num) || num < 0){ issues.push({code: isW ? 'weight' : 'int', row:i, col:k, a:raw}); o[k] = NaN; continue; }
      if (isW && num > 1) issues.push({code:'weight1', row:i, col:k});
      if (!isW && !Number.isSafeInteger(num)) issues.push({code:'int', row:i, col:k, a:raw});
      o[k] = num;
    }
    return o;
  });
  if (type !== 'weekly'){
    const seen = new Map();
    clean.forEach((r, i) => { if (seen.has(r.group)) issues.push({code:'dupgroup', row:i, col:'group', a:r.group}); seen.set(r.group, i); });
  }
  if (type === 'amr') clean.forEach((r, i) => { if (r.positive > r.tested) issues.push({code:'pos>tested', row:i, col:'positive'}); });
  if (type === 'weekly'){
    if (clean.length < 9) issues.push({code:'min9', a:clean.length});
    const sorted = [...clean].sort((x, y) => x.date.localeCompare(y.date));
    const t = sorted.map(r => Date.parse(r.date + 'T00:00:00Z'));
    sorted.forEach((r, i) => {
      const bad = !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(t[i]) || new Date(t[i]).toISOString().slice(0, 10) !== r.date;
      if (bad) issues.push({code:'date', row: clean.indexOf(r), col:'date', a:r.date});
      else if (i && t[i] - t[i-1] !== 604800000) issues.push({code:'gap', row: clean.indexOf(r), col:'date', a:r.date});
    });
  }
  if (type === 'standard'){
    const sum = clean.reduce((s, r) => s + (r.weight || 0), 0);
    if (Math.abs(sum - 1) > 1e-8) issues.push({code:'wsum', a:sum});
    clean.forEach((r, i) => { if (!(r.a + r.b && r.c + r.d)) issues.push({code:'zeroden', row:i}); });
  }
  return {issues, clean: issues.length ? null : clean};
}

const div = (a, b) => b > 0 ? a / b : null;
function wilson(a, b){
  if (!b) return [null, null];
  const p = a / b, z = 1.95996398454, d = 1 + z*z/b, m = (p + z*z/(2*b)) / d, h = z * Math.sqrt(p*(1-p)/b + z*z/(4*b*b)) / d;
  return [Math.max(0, m - h), Math.min(1, m + h)];
}
function ratio(a, b, c, d, or){
  const est = or ? (a+b > 0 && c+d > 0 && b*c > 0 ? a*d/(b*c) : null)
                 : (a+b > 0 && c+d > 0 && c > 0 ? (a/(a+b)) / (c/(c+d)) : null);
  if (![a,b,c,d].every(x => x > 0)) return {estimate: est, ci95:[null, null], note:'zero-cell'};
  const se = Math.sqrt(or ? 1/a + 1/b + 1/c + 1/d : 1/a - 1/(a+b) + 1/c - 1/(c+d));
  return {estimate: est, ci95:[Math.exp(Math.log(est) - 1.96*se), Math.exp(Math.log(est) + 1.96*se)]};
}

function calc(type, clean){
  let results;
  if (type === 'weekly'){
    const rows = [...clean].sort((x, y) => x.date.localeCompare(y.date));
    results = rows.map((r, i) => {
      const hist = rows.slice(Math.max(0, i - 8), i).map(x => x.cases);
      const mean = hist.reduce((a, b) => a + b, 0) / 8;
      const sd = Math.sqrt(hist.reduce((a, b) => a + (b - mean) ** 2, 0) / 7);
      const th = mean + 3 * sd;
      return {...r, expected: i >= 8 ? mean : null, threshold: i >= 8 ? th : null, signal: i >= 8 ? r.cases > th : null};
    });
  } else if (type === 'amr'){
    results = clean.map(r => ({...r, proportion: div(r.positive, r.tested), wilson95: wilson(r.positive, r.tested)}));
  } else if (type === 'diagnostic'){
    results = clean.map(r => ({...r, sensitivity: div(r.a, r.a + r.c), sensitivity95: wilson(r.a, r.a + r.c),
      specificity: div(r.d, r.b + r.d), specificity95: wilson(r.d, r.b + r.d), ppv: div(r.a, r.a + r.b), npv: div(r.d, r.c + r.d)}));
  } else if (type === 'cohort'){
    results = clean.map(r => ({...r, risk_exposed: div(r.a, r.a + r.b), risk_unexposed: div(r.c, r.c + r.d),
      RR: ratio(r.a, r.b, r.c, r.d), OR: ratio(r.a, r.b, r.c, r.d, true)}));
  } else {
    const sum = clean.reduce((s, r) => s + r.weight, 0);
    const x = Math.min(1, clean.reduce((s, r) => s + (r.weight/sum) * r.a/(r.a + r.b), 0));
    const y = Math.min(1, clean.reduce((s, r) => s + (r.weight/sum) * r.c/(r.c + r.d), 0));
    results = [{standardized_exposed: x, standardized_unexposed: y, RR: div(x, y), RD: x - y}];
  }
  return results;
}

/* Illustrative one-week-ahead corridor for weekly counts (NOT part of RC13; clearly labelled in UI).
   Mean of last 8 weeks, variance = max(mean, sample variance); normal-approx. prediction interval. */
function projectNext(results){
  const last8 = results.slice(-8).map(r => r.cases);
  if (last8.length < 8) return null;
  const m = last8.reduce((a, b) => a + b, 0) / 8;
  const v = Math.max(m, last8.reduce((a, b) => a + (b - m) ** 2, 0) / 7);
  const se = Math.sqrt(v * (1 + 1/8));
  const dt = new Date(Date.parse(results.at(-1).date + 'T00:00:00Z') + 604800000).toISOString().slice(0, 10);
  const band = z => [Math.max(0, m - z*se), m + z*se];
  return {date: dt, mean: m, b50: band(.674), b80: band(1.2816), b95: band(1.96)};
}

/* Bayes: PPV/NPV at a chosen prevalence given Se/Sp (for the interactive slider). */
function ppvNpv(se, sp, prev){
  const tp = se * prev, fn = (1 - se) * prev, fp = (1 - sp) * (1 - prev), tn = sp * (1 - prev);
  return {ppv: tp + fp > 0 ? tp / (tp + fp) : null, npv: tn + fn > 0 ? tn / (tn + fn) : null};
}

/* SEIR Euler integration with sub-steps (same parameterisation as the RC5 kernel: beta, sigma, gamma). */
function seir({beta, sigma, gamma, S, E, I, R, days = 30, substeps = 24}){
  const N = S + E + I + R, out = [{day:0, S, E, I, R}], dt = 1 / substeps;
  let s = S, e = E, i = I, r = R;
  for (let d = 1; d <= days; d++){
    for (let k = 0; k < substeps; k++){
      const inf = beta * s * i / N * dt, ei = sigma * e * dt, ir = gamma * i * dt;
      s -= inf; e += inf - ei; i += ei - ir; r += ir;
    }
    out.push({day:d, S:s, E:e, I:i, R:r});
  }
  return out;
}

/* Pure-JS SHA-256 (crypto.subtle is unavailable on some file:// contexts). Input: Uint8Array. */
function sha256(bytes){
  const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const l = bytes.length, total = ((l + 9 + 63) >> 6) << 6, buf = new Uint8Array(total);
  buf.set(bytes); buf[l] = 0x80;
  const dv = new DataView(buf.buffer); dv.setUint32(total - 4, (l * 8) >>> 0); dv.setUint32(total - 8, Math.floor(l / 0x20000000));
  const w = new Uint32Array(64), rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < total; o += 64){
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++){
      const s0 = rotr(w[i-15], 7) ^ rotr(w[i-15], 18) ^ (w[i-15] >>> 3), s1 = rotr(w[i-2], 17) ^ rotr(w[i-2], 19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++){
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}

if (typeof module !== 'undefined') module.exports = {METHODS, parseCSV, validate, calc, wilson, ratio, projectNext, ppvNpv, seir, sha256};
