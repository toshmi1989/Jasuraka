/* ===== Shell: navigation, routing, theme/language, command palette ===== */
const NAV = () => [
  {g: T('Работа', 'Иш'), items: [['overview', 'home', T('Обзор', 'Умумий кўриниш'), ''], ['map', 'map', T('Карта ситуации', 'Вазият харитаси'), 'new'], ['upload', 'upload', T('Загрузка и анализ', 'Юклаш ва таҳлил'), 'RC13']]},
  {g: T('Научные модули', 'Илмий модуллар'), items: [['held', 'pulse', T('Раннее предупреждение', 'Эрта огоҳлантириш'), 'Held'], ['cho', 'flask', T('AMR и лаборатории', 'AMR ва лабораториялар'), 'Cho'], ['gordis', 'scale', T('Эпидемиол. анализ', 'Эпидемиол. таҳлил'), 'Gordis'], ['rothman', 'graph', T('Причинный анализ', 'Сабабий таҳлил'), 'Rothman']]},
  {g: T('База знаний', 'Билимлар базаси'), items: [['library', 'book', T('Библиотека ВОЗ', 'ЖССТ кутубхонаси'), '65'], ['national', 'law', T('Нормативы Узбекистана', 'Ўзбекистон меъёрлари'), ''], ['updates', 'refresh', T('Контроль обновлений', 'Янгиланиш назорати'), '58']]},
  {g: T('Качество', 'Сифат'), items: [['validation', 'shield', T('Валидация', 'Валидация'), '']]}
];
const PAGES = {overview: pageOverview, map: pageMap, upload: pageUpload, held: pageHeld, cho: pageCho, gordis: pageGordis, rothman: pageRothman, library: pageLibrary, national: pageNational, updates: pageUpdates, validation: pageValidation};
const SUBTITLE = () => ({map: T('Рельеф · фильтры по категориям · мигающие сигналы · динамика за год', 'Рельеф · тоифалар фильтри · милтилловчи сигналлар · йиллик динамика'), overview: T('Единая панель для эпидемиологической аналитики', 'Эпидемиологик аналитика учун ягона панель'), upload: T('Локально: ваши данные не покидают браузер', 'Маҳаллий: маълумотингиз браузердан чиқмайди'), held: T('Временные ряды · детекторы · прогноз · Rt · SEIR', 'Вақт қаторлари · детекторлар · прогноз · Rt · SEIR'), cho: T('Знаменатели · AMR · первые изоляты · задержки', 'Махражлар · AMR · биринчи изолятлар · кечикишлар'), gordis: T('Диагностика · вспышки · когорты · case-control', 'Диагностика · авж олиш · когорталар · case-control'), rothman: T('Стандартизация · взаимодействие · DAG · смещение', 'Стандартлаштириш · ўзаро таъсир · DAG · силжиш'), library: T('Поиск профилей и официальных источников', 'Профиллар ва расмий манбалар қидируви'), national: T('Реестр и проверка редакций', 'Реестр ва таҳрирларни текшириш'), updates: T('Проверка изменений источников', 'Манбалар ўзгаришини текшириш'), validation: T('Контрольные тесты и план экспертной оценки', 'Назорат тестлари ва эксперт баҳолаш режаси')});
const title = r => NAV().flatMap(g => g.items).find(i => i[0] === r)?.[2] || '';

function go(route){ if (!PAGES[route]) route = 'overview'; if (location.hash !== '#' + route) location.hash = '#' + route; else renderView(); }
function renderNav(){
  const nav = $('#nav'); nav.replaceChildren();
  NAV().forEach(g => { nav.append(h('div.navgroup', g.g)); g.items.forEach(([r, i, label, badge]) => nav.append(h('button.nav-item' + (S.route === r ? '.on' : ''), {onclick: () => go(r), 'aria-current': S.route === r ? 'page' : null, title: label}, h('span.i', {html: icon(i)}), h('span.t', label), badge ? h('span.b', badge) : null))); });
}
function renderChrome(){
  document.documentElement.lang = S.lang === 'uz' ? 'uz-Cyrl' : 'ru'; document.documentElement.dataset.theme = S.theme;
  $('#shell').classList.toggle('collapsed', S.collapsed);
  $('#t-eyebrow').textContent = T('ЭПИДЕМИОЛОГИЧЕСКАЯ АНАЛИТИКА', 'ЭПИДЕМИОЛОГИК АНАЛИТИКА');
  $('#sidemode').textContent = T('Автономный режим · без сервера', 'Автоном режим · серверсиз');
  $('#sidenote').textContent = T('Синтетические данные · нет связи с государственными базами', 'Синтетик маълумотлар · давлат базалари билан боғланиш йўқ');
  $('#disc').textContent = S.route === 'upload' ? T('Локальный исследовательский анализ. Не для оперативных решений. Данные не покидают ваш браузер и не сохраняются.', 'Маҳаллий тадқиқот таҳлили. Оператив қарорлар учун эмас. Маълумот браузердан чиқмайди ва сақланмайди.') : ['library', 'national', 'updates', 'validation'].includes(S.route) ? T('Источники и проекты для экспертной проверки; не утверждённые протоколы.', 'Манбалар ва эксперт текшируви учун лойиҳалар; тасдиқланган протоколлар эмас.') : T('Учебные сценарии. Не использовать для реальных решений эпиднадзора или медицинских заключений.', 'Ўқув сценарийлари. Ҳақиқий эпидемиологик назорат қарорлари ёки тиббий хулосалар учун ишлатманг.');
  $$('#langseg button').forEach(b => b.classList.toggle('on', b.dataset.l === S.lang));
  $('#themebtn').innerHTML = icon(S.theme === 'dark' ? 'sun' : 'moon'); $('#themebtn').title = T('Тема', 'Мавзу');
  $('#searchlbl').textContent = T('Поиск', 'Қидирув');
  $('#footer').textContent = T('EpiNexPH AI · RC13 · исследовательский прототип · 18.12.2026', 'EpiNexPH AI · RC13 · тадқиқот прототипи · 18.12.2026');
  renderNav();
}
function renderView(){
  const v = $('#view'), page = PAGES[S.route]; renderChrome();
  $('#t-title').textContent = title(S.route); $('#t-sub').textContent = SUBTITLE()[S.route] || '';
  document.title = title(S.route) + ' · EpiNexPH';
  v.replaceChildren(page()); observeReveal(v); runCounters(v);
  $('#shell').classList.remove('open');
}
function route(){ const r = (location.hash.replace(/^#\/?/, '') || 'overview'); S.route = PAGES[r] ? r : 'overview'; window.scrollTo(0, 0); const v = $('#view'); v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; renderView(); }

/* ---------- command palette ---------- */
let pal = {sel: 0, items: []};
function paletteItems(q){
  const it = [];
  NAV().flatMap(g => g.items).forEach(([r, , label]) => it.push({t: label, s: T('Раздел', 'Бўлим'), run: () => go(r)}));
  it.push({t: T('Показать пример (корь, недельный)', 'Намунани кўрсатиш (қизамиқ, ҳафталик)'), s: T('Действие', 'Амал'), run: startDemo}, {t: S.theme === 'dark' ? T('Светлая тема', 'Ёруғ мавзу') : T('Тёмная тема', 'Қоронғи мавзу'), s: T('Действие', 'Амал'), run: toggleTheme}, {t: S.lang === 'ru' ? 'Ўзбекча (кирилл)' : 'Русский', s: T('Язык', 'Тил'), run: () => setLang(S.lang === 'ru' ? 'uz' : 'ru')});
  Object.entries(METHOD_META()).forEach(([k, m]) => it.push({t: m.name, s: T('Метод анализа', 'Таҳлил усули'), run: () => { S.wb.type = k; S.wb.step = 1; go('upload'); renderWorkbench(); }}));
  REG.profiles.forEach(p => it.push({t: pname(p), s: T('Профиль · ', 'Профиль · ') + catLabel(p.category), run: () => { go('library'); setTimeout(() => openProfile(p), 80); }}));
  const t = q.trim().toLowerCase(), rank = x => x.t.toLowerCase().startsWith(t) ? 0 : x.t.toLowerCase().includes(t) ? 1 : 2;
  return (t ? it.filter(x => (x.t + ' ' + x.s).toLowerCase().includes(t)).sort((a, b) => rank(a) - rank(b)) : it.slice(0, 14)).slice(0, 40);
}
function openPalette(){ const bg = $('#cmd'), inp = $('#cmdq'); bg.classList.add('on'); inp.value = ''; pal.sel = 0; paintPalette(); inp.focus(); setTimeout(() => inp.focus(), 30); }
function closePalette(){ $('#cmd').classList.remove('on'); }
function paintPalette(){
  pal.items = paletteItems($('#cmdq').value); const ul = $('#cmdlist'); ul.replaceChildren();
  pal.items.forEach((x, i) => ul.append(h('li' + (i === pal.sel ? '.on' : ''), {role:'option', onclick: () => { closePalette(); x.run(); }, onmousemove: () => { if (pal.sel !== i){ pal.sel = i; $$('li', ul).forEach((l, j) => l.classList.toggle('on', j === i)); } }}, h('b', x.t), h('small', x.s))));
  if (!pal.items.length) ul.append(h('li', {style:{cursor:'default'}}, T('Ничего не найдено', 'Ҳеч нарса топилмади')));
  $('li.on', ul)?.scrollIntoView({block:'nearest'});
}
function toggleTheme(){ S.theme = S.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); document.documentElement.dataset.theme = S.theme; renderView(); }
function setLang(l){ S.lang = l; store.set('lang', l); renderView(); }

/* ---------- boot ---------- */
function boot(){
  $('#langseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setLang(b.dataset.l); });
  $('#themebtn').addEventListener('click', toggleTheme);
  $('#searchbtn').addEventListener('click', openPalette);
  $('#collapse').addEventListener('click', () => { S.collapsed = !S.collapsed; store.set('collapsed', S.collapsed); $('#shell').classList.toggle('collapsed', S.collapsed); });
  $('#menubtn').addEventListener('click', () => $('#shell').classList.toggle('open'));
  $('#drawerbg').addEventListener('click', closeDrawer);
  $('#cmd').addEventListener('mousedown', e => { if (e.target.id === 'cmd') closePalette(); });
  $('#cmdq').addEventListener('input', () => { pal.sel = 0; paintPalette(); });
  $('#cmdq').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown'){ pal.sel = Math.min(pal.items.length - 1, pal.sel + 1); paintPalette(); e.preventDefault(); }
    else if (e.key === 'ArrowUp'){ pal.sel = Math.max(0, pal.sel - 1); paintPalette(); e.preventDefault(); }
    else if (e.key === 'Enter'){ const x = pal.items[pal.sel]; if (x){ closePalette(); x.run(); } }
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); openPalette(); }
    else if (e.key === 'Escape'){ closePalette(); closeDrawer(); }
    else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ e.preventDefault(); openPalette(); }
  });
  window.addEventListener('scroll', () => $('#topbar').classList.toggle('stuck', scrollY > 8), {passive: true});
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeprint', () => $$('.reveal').forEach(x => x.classList.add('in')));
  route();
}
document.addEventListener('DOMContentLoaded', boot);
