/* ===== Knowledge base: library, national norms, source monitoring, validation ===== */
const REVIEW = k => ({page_opened:[T('карточка открыта','саҳифа очилган'),'warn'], sections_checked:[T('разделы прочитаны','бўлимлар ўқилган'),'ok'], limited_scope:[T('ограниченная область','чекланган соҳа'),'ind'], conflict:[T('расхождения','номувофиқлик'),'bad'], catalog_checked:[T('каталог проверен','каталог текширилган'),'gray'], not_confirmed:[T('не подтверждено','тасдиқланмаган'),'gray'], law_or_sanitary_only:[T('только закон/СанПиН','фақат қонун/СанҚваМ'),'ind']})[k] || [k, 'gray'];
const KIND = k => ({guidance:T('руководство','қўлланма'), portal:T('каталог','каталог'), reporting:T('стандарт отчётности','ҳисобот стандарти'), strategy:T('стратегия','стратегия'), national:T('нац. акт','миллий ҳужжат'), national_clinical:T('нац. клинический','миллий клиник'), national_portal:T('нац. портал','миллий портал'), historical:T('исторический','тарихий')})[k] || k;
function srcItem(s){
  const [rl, rt] = REVIEW(s.review_level), det = [s.section_ru ? (S.lang === 'uz' ? s.section_uz : s.section_ru) : '', s.audit_ru ? (S.lang === 'uz' ? s.audit_uz : s.audit_ru) : '', s.limit_ru ? (S.lang === 'uz' ? s.limit_uz : s.limit_ru) : ''].filter(Boolean).join(' · ');
  return h('div.src-item', h('div.row', pill(s.id, 'gray'), pill(KIND(s.kind)), pill(rl, rt), h('span.small.muted', {style:{marginLeft:'auto'}}, (S.lang === 'uz' ? s.date_uz || s.date : s.date))),
    h('div', {style:{margin:'6px 0 2px'}}, h('a', {href: s.url, target: '_blank', rel: 'noopener noreferrer'}, S.lang === 'uz' ? s.uz : s.ru)), det && h('div.small.muted', det), h('div.small.muted', T('проверено ', 'текширилган ') + s.checked));
}
const nationalStatus = p => { const c = (p.national_sources || []).filter(k => sourceById(k)?.review_level === 'conflict'); return [REVIEW(p.national_evidence), c.length]; };

/* ---------- WHO library ---------- */
const lib = {q:'', cat:'', natOnly:false};
function pageLibrary(){
  const grid = h('div.grid.g3'), count = h('span.muted.small'), root = h('div');
  const search = h('input.inp', {type:'search', placeholder: T('Поиск: корь, грипп, HIV, ВОЗ-источник…', 'Қидирув: қизамиқ, грипп, ОИВ, ЖССТ манбаси…'), value: lib.q, 'aria-label': T('Поиск', 'Қидирув'), oninput: e => { lib.q = e.target.value; paint(); }});
  const chips = h('div.chips');
  const paint = () => {
    const q = lib.q.trim().toLowerCase();
    const list = REG.profiles.filter(p => (!lib.cat || p.category === lib.cat) && (!lib.natOnly || ['sections_checked', 'limited_scope'].includes(p.national_evidence)) && (!q || [p.ru, p.uz, p.id, ...p.sources].join(' ').toLowerCase().includes(q)));
    chips.replaceChildren(h('button.chip' + (!lib.cat ? '.on' : ''), {onclick: () => { lib.cat = ''; paint(); }}, T('Все', 'Ҳаммаси') + ' · ' + REG.profiles.length), ...Object.keys(CAT_COLOR).map(c => h('button.chip' + (lib.cat === c ? '.on' : ''), {onclick: () => { lib.cat = lib.cat === c ? '' : c; paint(); }}, h('i.cat-dot', {style:{background: CAT_COLOR[c], marginRight: '7px'}}), catLabel(c) + ' · ' + REG.profiles.filter(p => p.category === c).length)));
    count.textContent = T(`Найдено: ${list.length} из ${REG.profiles.length}`, `Топилди: ${list.length} / ${REG.profiles.length}`);
    grid.replaceChildren(...list.map((p, i) => { const [[nl, nt], cf] = nationalStatus(p); return h('button.card.prof', {style:{animation:`viewIn .4s var(--ease) ${Math.min(i, 12) * 25}ms both`}, onclick: () => openProfile(p)}, h('div.row.spread', h('span.small', h('i.cat-dot', {style:{background: CAT_COLOR[p.category], marginRight:'6px'}}), catLabel(p.category)), pill(T('черновик', 'қоралама'), 'warn')), h('h3', pname(p)), h('p.small.muted', {style:{margin:0}}, (S.lang === 'uz' ? p.uz_focus : p.ru_focus)), h('div.row', {style:{marginTop:'auto'}}, pill(p.sources.length + ' ' + T('ист.', 'манба'), 'gray'), pill(nl, nt), cf ? pill('⚠ ' + cf, 'bad') : null)); }));
    if (!list.length) grid.append(h('div.empty', {style:{gridColumn:'1/-1'}}, T('Ничего не найдено — попробуйте другое слово.', 'Ҳеч нарса топилмади — бошқа сўз синаб кўринг.')));
  };
  root.append(card(T('Реестр заболеваний и источников', 'Касалликлар ва манбалар реестри'), T('65 профилей · 58 источников. Карточка — не юридическая сила: проверяйте действующую редакцию у специалиста и юриста.', '65 профиль · 58 манба. Карточка юридик кучга эга эмас: амалдаги таҳрирни мутахассис ва юристдан текширинг.'), h('div.row', {style:{marginBottom:'12px'}}, h('div', {style:{flex:1,minWidth:'220px'}}, search), h('label.check', {style:{padding:'8px 12px'}}, h('input', {type:'checkbox', checked: lib.natOnly, onchange: e => { lib.natOnly = e.target.checked; paint(); }}), T('с проверенными нац. разделами', 'текширилган миллий бўлимлар билан')), count), chips), grid);
  paint(); return root;
}
function openProfile(p){
  const [[nl, nt], cf] = nationalStatus(p), srcs = p.sources.map(sourceById).filter(Boolean), nat = (p.national_sources || []).map(sourceById).filter(Boolean);
  openDrawer(h('div', h('div.row', pill(catLabel(p.category)), pill(T('черновик', 'қоралама'), 'warn'), pill(nl, nt)), h('h2', {style:{margin:'10px 0 6px',fontSize:'26px'}}, pname(p)), h('p', S.lang === 'uz' ? p.uz_focus : p.ru_focus),
    cf ? note(T(`Есть несогласованные национальные источники: ${cf}. Проверьте действующую редакцию.`, `Мувофиқлаштирилмаган миллий манбалар: ${cf}. Амалдаги таҳрирни текширинг.`)) : null,
    h('div.row', {style:{margin:'14px 0'}}, h('button.btn.pri', {onclick: () => { S.wb.profile = p.id; S.wb.step = 1; closeDrawer(); go('upload'); toast(T('Профиль выбран для анализа', 'Профиль таҳлил учун танланди')); }}, ic('check'), T('Выбрать для анализа', 'Таҳлил учун танлаш')), h('button.btn', {onclick: () => download(`profile_${p.id}_sources.csv`, toCSV(['id', 'title', 'url', 'kind', 'review_level', 'checked'], [...srcs, ...nat].map(s => [s.id, s.ru, s.url, s.kind, s.review_level, s.checked])), 'text/csv;charset=utf-8')}, ic('download'), T('Источники CSV', 'Манбалар CSV'))),
    h('h3', {style:{margin:'18px 0 8px'}}, T('Источники ВОЗ и руководства', 'ЖССТ манбалари ва қўлланмалар')), srcs.map(srcItem), nat.length ? h('h3', {style:{margin:'18px 0 8px'}}, T('Национальные документы', 'Миллий ҳужжатлар')) : null, nat.map(srcItem),
    h('p.small.muted', T('Утверждение: ожидается независимая проверка (научная и юридическая).', 'Тасдиқлаш: мустақил (илмий ва ҳуқуқий) текширув кутилмоқда.'))));
}

/* ---------- Uzbekistan norms ---------- */
function pageNational(){
  const nat = REG.sources.filter(s => s.kind.startsWith('national') || s.id.startsWith('UZ')), ev = {};
  REG.profiles.forEach(p => ev[p.national_evidence] = (ev[p.national_evidence] || 0) + 1);
  const conflict = nat.filter(s => s.review_level === 'conflict'), q = h('input.inp', {type:'search', placeholder: T('Поиск по национальным документам…', 'Миллий ҳужжатлар бўйича қидирув…')}), list = h('div');
  const paint = () => { const t = q.value.toLowerCase(); list.replaceChildren(...nat.filter(s => !t || (s.ru + s.uz + s.id).toLowerCase().includes(t)).map(srcItem)); };
  q.addEventListener('input', paint);
  const root = h('div'); root.append(note(T('Не заменяет правовую экспертизу. Архив 2019 года не подтверждает актуальность СанПиН; используйте реестр Санэпидкомитета и текст Lex.uz.', 'Ҳуқуқий экспертизани алмаштирмайди. 2019 йил архиви СанҚваМ долзарблигини тасдиқламайди; Санэпидқўмита реестри ва Lex.uz матнидан фойдаланинг.')));
  root.append(h('div.grid.g4', {style:{marginTop:'16px'}}, kpi(T('Нац. документов', 'Миллий ҳужжатлар'), '', 'Lex.uz · MoH · Sanepidkomitet', {count: nat.length}), kpi(T('Профилей без подтверждения', 'Тасдиқсиз профиллар'), '', T('из 65', '65 дан'), {count: ev.not_confirmed || 0, tone:'warn'}), kpi(T('Разделы проверены', 'Бўлимлар текширилган'), '', T('профилей', 'профиль'), {count: (ev.sections_checked || 0) + (ev.limited_scope || 0), tone:'good'}), kpi(T('Расхождения', 'Номувофиқлик'), '', T('профилей с конфликтом', 'зиддиятли профиллар'), {count: ev.conflict || 0, tone:'bad'})));
  root.append(h('div.grid.g21', card(T('Реестр национальных документов', 'Миллий ҳужжатлар реестри'), T('Ссылки на Lex.uz и порталы; статус документальной проверки на 18.12.2026.', 'Lex.uz ва порталларга ҳаволалар; 18.12.2026 ҳолатига ҳужжат текшируви ҳолати.'), q, h('div', {style:{marginTop:'12px',maxHeight:'560px',overflow:'auto'}}, list)),
    h('div.stack', card(T('Национальное подтверждение по профилям', 'Профиллар бўйича миллий тасдиқ'), '', donut(Object.entries(ev).map(([k, v]) => ({label: REVIEW(k)[0], v, color: {not_confirmed:'#a7b8c2', sections_checked:'var(--chart-a)', conflict:'var(--chart-d)', limited_scope:'var(--chart-b)', law_or_sanitary_only:'var(--chart-c)'}[k] || '#999'})), {center: [REG.profiles.length, T('профилей', 'профиль')]})),
      conflict.length ? card(T('Требуют сверки', 'Солиштиришни талаб қилади'), T('Источники с расхождением редакций или применимости.', 'Таҳрир ёки қўлланилиш номувофиқ манбалар.'), conflict.map(srcItem)) : null)));
  paint(); return root;
}

/* ---------- Source monitoring ---------- */
function pageUpdates(){
  const by = {}; REG.sources.forEach(s => by[s.review_level] = (by[s.review_level] || 0) + 1);
  const root = h('div'); const q = h('input.inp', {type:'search', placeholder: T('Фильтр по источникам…', 'Манбалар бўйича фильтр…')}), tbl = h('div');
  const paint = () => { const t = q.value.toLowerCase(); tbl.replaceChildren(table(['ID', T('Документ', 'Ҳужжат'), T('Тип', 'Тури'), T('Проверка', 'Текширув'), T('Дата проверки', 'Текширув санаси')], REG.sources.filter(s => !t || (s.id + s.ru + s.uz).toLowerCase().includes(t)).map(s => [h('b', s.id), h('a', {href: s.url, target:'_blank', rel:'noopener noreferrer'}, S.lang === 'uz' ? s.uz : s.ru), KIND(s.kind), pill(...REVIEW(s.review_level)), s.checked]))); };
  q.addEventListener('input', paint);
  root.append(note(T('Автономный файл не выполняет сетевой мониторинг. Серверный режим RC13 сверяет страницы по SHA-256 при старте и каждые 24 часа; изменение хеша — повод для ручной проверки, а не отмена документа.', 'Автоном файл тармоқ мониторингини бажармайди. RC13 сервер режими саҳифаларни SHA-256 бўйича ишга тушганда ва ҳар 24 соатда солиштиради; хеш ўзгариши — қўлда текшириш сабаби, ҳужжатни бекор қилиш эмас.')));
  root.append(h('div.grid.g2', {style:{marginTop:'16px'}}, card(T('Статус документальной проверки', 'Ҳужжат текшируви ҳолати'), T('58 источников в реестре', 'Реестрда 58 манба'), propBars(Object.entries(by).map(([k, v], i) => ({label: REVIEW(k)[0], p: v / REG.sources.length, k: v, n: REG.sources.length, color: ['a', 'b', 'c', 'd'][i % 4]})))),
    card(T('Как работает контроль', 'Назорат қандай ишлайди'), '', h('div.timeline', [[T('Сверка при старте', 'Ишга тушганда солиштириш'), T('Сервер скачивает доступные страницы и считает SHA-256.', 'Сервер мавжуд саҳифаларни юклаб, SHA-256 ҳисоблайди.'), ''], [T('Повтор каждые 24 часа', 'Ҳар 24 соатда такрор'), T('Сравнение с предыдущим хешем.', 'Олдинги хеш билан солиштириш.'), ''], [T('Изменение ≠ новая редакция', 'Ўзгариш ≠ янги таҳрир'), T('Требуется ручная проверка специалиста.', 'Мутахассис қўлда текшириши керак.'), 'warn'], [T('Ошибка ≠ отмена', 'Хато ≠ бекор қилиш'), T('Сетевая ошибка не означает отмену документа.', 'Тармоқ хатоси ҳужжат бекор қилинганини англатмайди.'), 'ok']].map(([a, b, c]) => h('div.tl' + (c ? '.' + c : ''), h('b', a), h('div.small.muted', b)))), h('div.row', {style:{marginTop:'8px'}}, h('button.btn.sm', {disabled: true, title: T('Доступно только в серверном режиме', 'Фақат сервер режимида')}, ic('refresh'), T('Проверить сейчас (сервер)', 'Ҳозир текшириш (сервер)')), h('button.btn.sm', {onclick: () => download('source_register.csv', toCSV(['id', 'title_ru', 'title_uz', 'url', 'kind', 'review_level', 'checked'], REG.sources.map(s => [s.id, s.ru, s.uz, s.url, s.kind, s.review_level, s.checked])), 'text/csv;charset=utf-8')}, ic('download'), T('Реестр CSV', 'Реестр CSV'))))));
  root.append(card(T('Реестр источников', 'Манбалар реестри'), '', q, h('div', {style:{marginTop:'12px'}}, tbl))); paint(); return root;
}

/* ---------- Validation ---------- */
const CHECKS = () => {
  const run = (t, txt) => { const p = parseCSV(txt); return calc(t, validate(t, p.header, p.rows).clean); };
  return [
    [T('Недельный порог: 134 случая, среднее 13, порог 16,928, сигнал', 'Ҳафталик чегара: 134 ҳолат, ўртача 13, чегара 16,928, сигнал'), () => { const r = run('weekly', METHODS.weekly.sample), l = r.at(-1); return r.reduce((s, x) => s + x.cases, 0) === 134 && l.expected === 13 && Math.abs(l.threshold - 16.927922024247863) < 1e-9 && l.signal === true; }],
    [T('Доли 12/100 = 12% и 25/100 = 25% (Уилсон)', '12/100 = 12% ва 25/100 = 25% (Уилсон)'), () => { const r = run('amr', METHODS.amr.sample); return Math.abs(r[0].proportion - .12) < 1e-12 && Math.abs(r[1].wilson95[0] - .17545211362287852) < 1e-9; }],
    [T('Когорта: RR 2,0 (1,149–3,482) · OR 2,429 (1,211–4,870)', 'Когорта: RR 2,0 (1,149–3,482) · OR 2,429 (1,211–4,870)'), () => { const r = run('cohort', METHODS.cohort.sample)[0]; return r.RR.estimate === 2 && Math.abs(r.RR.ci95[0] - 1.148866) < 1e-6 && Math.abs(r.OR.ci95[1] - 4.870387) < 1e-6; }],
    [T('Диагностика: Se 80%, Sp 90%, PPV 88,9%, NPV 81,8%', 'Диагностика: Se 80%, Sp 90%, PPV 88,9%, NPV 81,8%'), () => { const r = run('diagnostic', METHODS.diagnostic.sample)[0]; return r.sensitivity === .8 && r.specificity === .9 && Math.abs(r.ppv - 8 / 9) < 1e-12 && Math.abs(r.npv - 9 / 11) < 1e-12; }],
    [T('Стандартизация: 18% и 11%, RR 1,636, RD 7 п.п.', 'Стандартлаштириш: 18% ва 11%, RR 1,636, RD 7 п.п.'), () => { const r = run('standard', METHODS.standard.sample)[0]; return Math.abs(r.standardized_exposed - .18) < 1e-12 && Math.abs(r.standardized_unexposed - .11) < 1e-12 && Math.abs(r.RR - 1.636364) < 1e-6; }],
    [T('Неверный числитель (101/100) отклонён', 'Нотўғри сурат (101/100) рад этилди'), () => { const p = parseCSV('group,positive,tested\nA,101,100'); return validate('amr', p.header, p.rows).issues.some(i => i.code === 'pos>tested'); }],
    [T('Недельный ряд с пропуском недели отклонён', 'Ҳафта тушиб қолган қатор рад этилди'), () => { const p = parseCSV('date,cases\n2026-01-05,1\n2026-01-12,1\n2026-01-19,1\n2026-01-26,1\n2026-02-02,1\n2026-02-16,1\n2026-02-23,1\n2026-03-02,1\n2026-03-09,1'); return validate('weekly', p.header, p.rows).issues.some(i => i.code === 'gap'); }],
    [T('Нулевая ячейка: интервал недоступен, а не «0»', 'Нол катак: оралиқ мавжуд эмас, «0» эмас'), () => run('cohort', 'group,a,b,c,d\nX,0,10,5,5')[0].RR.ci95[0] === null],
    [T('SHA-256: эталонные векторы', 'SHA-256: эталон векторлар'), () => sha256(new TextEncoder().encode('abc')) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [T('SHA-256 образца weekly = значение из протокола аудита', 'weekly намунаси SHA-256 = аудит протоколи қиймати'), () => sha256(new TextEncoder().encode(METHODS.weekly.sample)) === '7324289e5f7fea6de45aaff3d0062e25826d41afdf3e9f1d34bcee00c4e677ab']
  ];
};
const AUDIT = () => [
  ['ok', 'PASS', T('10 разделов, RU/UZ', '10 бўлим, RU/UZ'), T('симулированный DOM', 'симуляцияланган DOM')],
  ['ok', 'PASS', T('Выбор профиля, поиск', 'Профиль танлаш, қидирув'), T('симулированный DOM', 'симуляцияланган DOM')],
  ['ok', 'PASS', T('Шаблон CSV, загрузчик, контекст, обезличивание, SHA-256', 'CSV шаблон, юкловчи, контекст, шахссизлантириш, SHA-256'), T('обработчики интерфейса, учебные файлы', 'интерфейс ишловчилари, ўқув файллар')],
  ['ok', 'PASS', T('5 методов × 2 языка', '5 усул × 2 тил'), T('все значения из руководства', 'қўлланмадаги барча қийматлар')],
  ['ok', 'PASS', T('300 наборов, 1 350 строк', '300 тўплам, 1 350 қатор'), T('контроль Python/SciPy', 'Python/SciPy назорати')],
  ['ok', 'PASS', T('650 профиль–метод–язык', '650 профиль–усул–тил'), T('структура, ссылки, блокировка инфекционного сценария при НИЗ; не экспертиза', 'тузилма, ҳаволалар, ЮБК да юқумли сценарий блоки; экспертиза эмас')],
  ['warn', 'PASS*', T('10 PDF, 10 XLSX', '10 PDF, 10 XLSX'), T('с замечаниями: символы №, 10⁻⁸; нет ссылок-аннотаций', 'изоҳлар билан: №, 10⁻⁸ белгилари; ҳавола аннотациялари йўқ')],
  ['ok', 'PASS', T('Диагностические ошибки', 'Диагностик хатолар'), T('неверный числитель, нет согласия, устаревший отчёт', 'нотўғри сурат, розилик йўқ, эскирган ҳисобот')],
  ['ok', 'PASS', T('8 серверных unit-тестов + 1 HTTP', '8 сервер unit-тест + 1 HTTP'), T('источники и модель имитированы', 'манбалар ва модель имитация қилинган')],
  ['bad', 'БЛОК', T('Браузер Chrome/Edge, скачивание через диалог', 'Chrome/Edge браузери, диалог орқали юклаш'), T('нет бинарного файла Chromium', 'Chromium бинар файли йўқ')],
  ['bad', T('НЕ ВЫПОЛНЕН', 'БАЖАРИЛМАГАН'), T('Реальный Microsoft Excel', 'Ҳақиқий Microsoft Excel'), ''],
  ['bad', T('НЕ ВЫПОЛНЕН', 'БАЖАРИЛМАГАН'), T('RAG', 'RAG'), T('модель не настроена', 'модель созланмаган')],
  ['bad', T('НЕ ВЫПОЛНЕНА', 'БАЖАРИЛМАГАН'), T('Нац. акты · независимая экспертиза · редактура UZ', 'Миллий ҳужжатлар · мустақил экспертиза · UZ таҳрири'), '']
];
const KNOWN = () => [
  [T('PDF: символ № → «?», показатель 10⁻⁸ искажён', 'PDF: № белгиси → «?», 10⁻⁸ бузилган'), T('Здесь нет встроенного PDF-генератора: отчёт — HTML + печать в PDF средствами браузера (шрифты системные, Unicode сохраняется).', 'Бу ерда ичига ўрнатилган PDF генератор йўқ: ҳисобот — HTML + браузер орқали PDF га чоп (тизим шрифтлари, Unicode сақланади).'), 'ok'],
  [T('Перерисовка сбрасывает файл и флажок обезличивания', 'Қайта чизиш файл ва шахссизлантириш белгисини ўчиради'), T('Исправлено: данные, согласие и контекст хранятся в состоянии; виден статус последнего принятого файла; при изменении входа отчёт помечается «устарел».', 'Тузатилди: маълумот, розилик ва контекст ҳолатда сақланади; охирги қабул қилинган файл ҳолати кўринади; киришлар ўзгарса ҳисобот «эскирган» дейилади.'), 'ok'],
  [T('В PDF нет кликабельных ссылок', 'PDF да босиладиган ҳаволалар йўқ'), T('В HTML-отчёте и в библиотеке ссылки активны; при печати в PDF браузер сохраняет их как аннотации.', 'HTML ҳисобот ва кутубхонада ҳаволалар фаол; PDF га чоп қилишда браузер уларни аннотация сифатида сақлайди.'), 'ok'],
  [T('Браузерный тест обходил 9 из 10 маршрутов', 'Браузер тести 10 дан 9 маршрутни айланиб ўтган'), T('Для этого дашборда проверка выполнена в Chromium (Playwright) по всем страницам — см. tests/browser.mjs. Chrome/Edge вручную и диалоги скачивания — всё ещё обязательны.', 'Ушбу дашборд учун Chromium (Playwright) да барча саҳифалар текширилди — tests/browser.mjs. Chrome/Edge қўлда ва юклаш диалоглари — ҳали ҳам зарур.'), 'warn'],
  [T('Экспертиза терминов, правовой статус, реальная модель', 'Терминлар экспертизаси, ҳуқуқий ҳолат, ҳақиқий модель'), T('Не подтверждены. Не использовать для обязательных мероприятий и официальных решений. Новые узбекские тексты интерфейса требуют профессиональной редактуры.', 'Тасдиқланмаган. Мажбурий тадбирлар ва расмий қарорлар учун ишлатманг. Интерфейснинг янги ўзбекча матнлари касбий таҳрирни талаб қилади.'), 'bad'],
  [T('Только экспорт XLSX; 4 модуля не пересчитывают ваши данные', 'XLSX фақат экспорт; 4 модуль маълумотингизни қайта ҳисобламайди'), T('Ограничения методологии. В этом дашборде экспорт — HTML, CSV (UTF-8 BOM, открывается в Excel), JSON. Нативный XLSX из RC13 не портирован.', 'Услубий чекловлар. Бу дашбордда экспорт — HTML, CSV (UTF-8 BOM, Excel да очилади), JSON. RC13 даги ўзлик XLSX кўчирилмаган.'), 'warn']
];
const PLAN = () => [T('Сверить формулы и ДИ с независимой реализацией (R или Stata).', 'Формулалар ва ИО ни мустақил R ёки Stata ҳисоби билан солиштириш.'), T('Ретроспективно проверить сигналы на подтверждённых событиях; оценить чувствительность и число ложных тревог.', 'Сигналларни тасдиқланган воқеаларда ретроспектив текшириш; сезгирлик ва сохта тревогалар сонини баҳолаш.'), T('Два независимых эксперта проверяют выводы, источники, действующие нормы и переводы; спор решает третий.', 'Икки мустақил эксперт хулосалар, манбалар, амалдаги меъёрлар ва таржималарни текширади; низони учинчиси ҳал қилади.'), T('Для ИИ — точность ссылок, неподтверждённые утверждения, пропуски, безопасность; при ошибке вывод не использовать.', 'СИ учун — ҳаволалар аниқлиги, тасдиқланмаган даъволар, туширилганлар, хавфсизлик; хато бўлса хулосадан фойдаланмаслик.'), T('Зафиксировать протокол, критерии приёмки, версию данных и подписи до внедрения.', 'Жорий этишдан олдин протокол, қабул мезонлари, маълумот версияси ва имзоларни қайд этиш.')];

function pageValidation(){
  const root = h('div'), log = h('div.stack', {style:{gap:'6px'}}), sum = h('div'); let ran = false;
  const runAll = async () => {
    log.replaceChildren(); sum.replaceChildren(); let ok = 0; const cs = CHECKS();
    for (const [name, fn] of cs){
      let pass = false, ms; const t0 = performance.now(); try { pass = !!fn(); } catch { pass = false; } ms = (performance.now() - t0).toFixed(1);
      if (pass) ok++; log.append(h('div.issue' + (pass ? '.ok' : ''), {style:{animation:'viewIn .3s both'}}, h('b', pass ? '✓ PASS' : '✕ FAIL'), h('span', {style:{flex:1}}, name), h('span.mono.small', ms + ' ms')));
      if (!reduced()) await new Promise(r => setTimeout(r, 110));
    }
    sum.replaceChildren(h('div.row', pill(`${ok} / ${cs.length}`, ok === cs.length ? 'ok' : 'bad'), h('span.muted.small', T('Автотесты — не научная валидация.', 'Автотестлар — илмий валидация эмас.'))));
  };
  root.append(note(T('Автоматические тесты не являются научной валидацией. Независимая оценка ещё не выполнена.', 'Автоматик тестлар илмий валидация эмас. Мустақил баҳолаш ҳали бажарилмаган.')));
  root.append(h('div.grid.g2', {style:{marginTop:'16px'}}, card(T('Самопроверка прямо в браузере', 'Браузерда ўз-ўзини текшириш'), T('Движок пересчитывает контрольные значения из руководства и протокола аудита.', 'Движок қўлланма ва аудит протоколидаги назорат қийматларини қайта ҳисоблайди.'), h('button.btn.pri', {onclick: runAll, style:{marginBottom:'12px'}}, ic('play'), T('Запустить проверки', 'Текширувларни ишга тушириш')), log, sum),
    card(T('Результаты технического аудита RC13', 'RC13 техник аудити натижалари'), T('18.12.2026 · Исследовательский прототип, не сертификация', '18.12.2026 · Тадқиқот прототипи, сертификация эмас'), h('div.timeline', AUDIT().map(([t, s, name, detail]) => h('div.tl.' + t, h('div.row', pill(s, t === 'ok' ? 'ok' : t === 'warn' ? 'warn' : 'bad'), h('b', name)), detail && h('div.small.muted', detail)))))));
  root.append(card(T('Выявленные замечания и что с ними в этом дашборде', 'Аниқланган изоҳлар ва бу дашбордда уларга муносабат'), '', h('div.stack', KNOWN().map(([a, b, t]) => h('div.card.flat', h('div.row', pill(t === 'ok' ? T('закрыто', 'ёпилган') : t === 'warn' ? T('частично', 'қисман') : T('открыто', 'очиқ'), t), h('b', a)), h('p.small.muted', {style:{margin:'6px 0 0'}}, b))))));
  const done = store.get('plan', {});
  root.append(card(T('Независимая оценка: до пилота', 'Мустақил баҳолаш: пилотгача'), T('Отметки сохраняются только в этом браузере.', 'Белгилар фақат шу браузерда сақланади.'), PLAN().map((txt, i) => h('label.todo' + (done[i] ? '.done' : ''), h('input', {type:'checkbox', checked: !!done[i], onchange: e => { done[i] = e.target.checked; store.set('plan', done); e.target.parentElement.classList.toggle('done', done[i]); }}), h('span', h('b', (i + 1) + '. '), txt)))));
  return root;
}
