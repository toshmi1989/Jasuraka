/* ===== Core: state, i18n, DOM helpers, icons, toasts, motion utilities ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d){ try { const v = localStorage.getItem('epx.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v){ try { localStorage.setItem('epx.' + k, JSON.stringify(v)); } catch {} }
};
const S = {
  lang: store.get('lang', 'ru'),
  theme: store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  collapsed: store.get('collapsed', false),
  route: 'overview',
  scenario: {held:'baseline', cho:'baseline', gordis:'baseline', rothman:'baseline'},
  // workbench (user data lives only in memory — never persisted)
  wb: {step:1, type:'weekly', text:'', fileName:'', fileSha:'', consent:false, profile:'', ctx:{territory:'', period:'', population:'', source:''}, report:null, accepted:null}
};
const T = (ru, uz) => S.lang === 'uz' ? (uz ?? ru) : ru;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const loc = () => S.lang === 'uz' ? 'uz-UZ' : 'ru-RU';
const fmt = (x, d = 2) => typeof x === 'number' && Number.isFinite(x) ? new Intl.NumberFormat(loc(), {maximumFractionDigits: d}).format(x) : '—';
const pct = (x, d = 1) => typeof x === 'number' && Number.isFinite(x) ? fmt(x * 100, d) + '%' : '—';
const pctv = (x, d = 1) => typeof x === 'number' ? fmt(x, d) + '%' : '—';
const ci = (a, scale = 1, d = 2) => Array.isArray(a) && a[0] !== null && a[0] !== undefined ? a.map(v => fmt(v * scale, d)).join(' – ') : T('ДИ недоступен', 'ИО мавжуд эмас');
const ciPct = a => Array.isArray(a) && a[0] !== null ? pct(a[0]) + ' – ' + pct(a[1]) : '—';

/* Hyperscript: h('div.card#id', {onclick}, child, ...) ; strings become text nodes. */
function h(sel, attrs, ...kids){
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))){ kids.unshift(attrs); attrs = null; }
  const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(sel) || [];
  const el = document.createElement(m[1] || 'div');
  (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, v) => t === '.' ? el.classList.add(v) : el.id = v);
  for (const [k, v] of Object.entries(attrs || {})){
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'class') v.split(' ').filter(Boolean).forEach(c => el.classList.add(c));
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = k => { if (k === null || k === undefined || k === false) return; if (Array.isArray(k)) k.forEach(add); else el.append(k instanceof Node ? k : document.createTextNode(String(k))); };
  kids.forEach(add);
  return el;
}

const ICON = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  upload:'<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
  pulse:'<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  flask:'<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 001.3 2.2h12.4a1.5 1.5 0 001.3-2.2L14 9V3"/><path d="M7.5 15h9"/>',
  scale:'<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7a3 3 0 006 0z"/><path d="M19 7l-3 7a3 3 0 006 0z"/>',
  graph:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8 7l8 1M7 8l4 8M17 10l-4 6"/>',
  book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5"/><path d="M9 7h6"/>',
  law:'<path d="M12 3v18"/><path d="M6 21h12"/><path d="M4 8h16"/><path d="M6 8l-2 6a3 3 0 004 0L6 8zM18 8l-2 6a3 3 0 004 0l-2-6z"/>',
  refresh:'<path d="M20 11a8 8 0 00-14.5-4M4 4v4h4"/><path d="M4 13a8 8 0 0014.5 4M20 20v-4h-4"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  moon:'<path d="M21 13A9 9 0 1111 3a7 7 0 0010 10z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.01"/>',
  download:'<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/>',
  file:'<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  print:'<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  map:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  play:'<path d="M7 4l13 8-13 8z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  link:'<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  chevron:'<path d="M15 6l-6 6 6 6"/>',
  table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
  bars:'<path d="M5 20V10M12 20V4M19 20v-7"/>',
  pie:'<path d="M12 3v9h9a9 9 0 11-9-9z"/>',
  spark:'<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
  scatter:'<circle cx="7" cy="16" r="1.6"/><circle cx="12" cy="9" r="1.6"/><circle cx="17" cy="13" r="1.6"/><path d="M3 21V3M3 21h18"/>'
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
const ic = n => h('span', {html: icon(n), style:{display:'inline-grid'}});
const svgIcon = (n, cls) => h('span', {class: cls || 'i', html: icon(n)});

/* ---------- toasts ---------- */
function toast(msg, kind = 'ok', ms = 3600){
  const box = $('#toasts'); const el = h('div.toast.' + kind, {role:'status'}, msg); box.append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

/* ---------- motion utilities ---------- */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el, to, {d = 0, dur = 1100, fmtFn} = {}){
  const f = fmtFn || (v => fmt(v, d));
  if (reduced() || !Number.isFinite(to)){ el.textContent = f(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
let io;
function observeReveal(root = document){
  if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.08, rootMargin:'0px 0px -30px 0px'});
  $$('.reveal:not(.in)', root).forEach((el, i) => { el.style.setProperty('--i', i % 8); io.observe(el); });
}
const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();
function download(name, content, mime){
  if (FRAMED){ // sandboxed viewers block downloads: show the text with a Copy button instead
    const ta = h('textarea', {rows: 16, readonly: true, style:{width:'100%'}, 'aria-label': name}); ta.value = content instanceof Blob ? '' : content;
    openDrawer(h('div', h('h3', name), h('p.small.muted', T('Скачивание в этом окне недоступно — скопируйте текст и сохраните в файл с этим именем.', 'Бу ойнада юклаш мумкин эмас — матнни нусхалаб, шу номли файлга сақланг.')), ta,
      h('div.row', {style:{marginTop:'12px'}}, h('button.btn.pri', {onclick: async () => { ta.select(); try { await navigator.clipboard.writeText(ta.value); toast(T('Скопировано', 'Нусхаланди')); } catch { document.execCommand && document.execCommand('copy'); toast(T('Выделено — нажмите Ctrl+C', 'Белгиланди — Ctrl+C босинг')); } }}, T('Копировать', 'Нусхалаш')))));
    return;
  }
  const blob = content instanceof Blob ? content : new Blob([content], {type: mime});
  const a = h('a', {href: URL.createObjectURL(blob), download: name}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const csvCell = v => { const s = v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' – ') : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCSV = (header, rows) => '\uFEFF' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');

/* ---------- small building blocks ---------- */
function kpi(label, value, detail, {tone = '', count, d = 0, spark, fmtFn, tip} = {}){
  const v = h('div.val', value);
  const el = h('div.card.kpi.reveal' + (tone ? '.' + tone : ''), {title: tip || ''}, h('div.lbl', label), v, h('div.det', detail || ''));
  if (typeof count === 'number') { v.textContent = '0'; el.dataset.count = count; el._cu = () => countUp(v, count, {d, fmtFn}); }
  if (spark) el.append(h('div.spark', {html: sparkline(spark, tone)}));
  return el;
}
function runCounters(root){
  $$('.kpi', root).forEach(k => { if (k._cu && !k._done){ k._done = 1; const o = new IntersectionObserver(es => { if (es[0].isIntersecting){ k._cu(); o.disconnect(); } }); o.observe(k); } });
}
const pill = (txt, tone = '') => h('span.pill' + (tone ? '.' + tone : ''), txt);
const card = (title, sub, ...kids) => h('section.card.reveal', title && h('h2', title), sub && h('p.sub', sub), ...kids);
const note = (txt, tone = 'warn') => h('div.disclaimer', {style:{margin:'12px 0 0'}}, h('span', {html: icon('info')}), h('span', txt));
function table(headers, rows, {num = [], cls = '', rowCls} = {}){
  const tb = h('tbody');
  rows.forEach((r, i) => tb.append(h('tr' + (rowCls && rowCls(r, i) ? '.' + rowCls(r, i) : ''), r.map((c, j) => c instanceof Node ? h('td' + (num.includes(j) ? '.num' : ''), c) : h('td' + (num.includes(j) ? '.num' : ''), c ?? '—')))));
  return h('div.tw', h('table' + (cls ? '.' + cls : ''), h('thead', h('tr', headers.map((x, j) => h('th' + (num.includes(j) ? '.num' : ''), {scope:'col'}, x)))), tb));
}
function details(title, obj){ return h('details.raw', h('summary', title), h('pre', JSON.stringify(obj, null, 2))); }
function openDrawer(content){
  const d = $('#drawer'), bg = $('#drawerbg'); d.replaceChildren(h('button.iconbtn', {style:{marginLeft:'auto',marginBottom:'8px'}, 'aria-label':T('Закрыть','Ёпиш'), html: icon('close'), onclick: closeDrawer}), content);
  d.classList.add('on'); bg.classList.add('on'); d.setAttribute('aria-hidden', 'false');
}
function closeDrawer(){ $('#drawer').classList.remove('on'); $('#drawerbg').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); }
