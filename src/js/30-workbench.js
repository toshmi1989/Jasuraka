/* ===== Workbench: wizard → validate → analyse → interpret → export ===== */
const METHOD_META = () => ({
  weekly:    {icon:'pulse',   name:T('Недельный эпиднадзор','Ҳафталик эпидемиологик назорат'), desc:T('Порог «среднее 8 недель + 3 SD» и сигнал по последней неделе','Аввалги 8 ҳафта ўртачаси + 3 SD чегараси ва охирги ҳафта сигнали'), row:T('Неделя + число случаев','Ҳафта + ҳолатлар сони')},
  amr:       {icon:'flask',   name:T('Доли положительных / AMR','Мусбат тестлар улуши / AMR'), desc:T('Доля и 95% интервал Уилсона по группам','Гуруҳлар бўйича улуш ва 95% Уилсон оралиғи'), row:T('Группа: положительные и протестированные','Гуруҳ: мусбат ва текширилганлар')},
  cohort:    {icon:'scale',   name:T('Когортный анализ (RR / OR)','Когорт таҳлили (RR / OR)'), desc:T('Риски, RR и OR с интервалами Вальда','Хавфлар, RR ва OR (Вальд оралиқлари)'), row:T('Одна таблица 2×2 на строку','Қаторига битта 2×2 жадвал')},
  diagnostic:{icon:'shield',  name:T('Диагностическая точность','Диагностик аниқлик'), desc:T('Se, Sp, PPV, NPV и зависимость от распространённости','Se, Sp, PPV, NPV ва тарқалганликка боғлиқлик'), row:T('Таблица 2×2: тест против эталона','2×2 жадвал: тест ва эталон')},
  standard:  {icon:'graph',   name:T('Прямая стандартизация','Бевосита стандартлаштириш'), desc:T('Стандартизованные риски, RR и разность рисков','Стандартлаштирилган хавфлар, RR ва фарқ'), row:T('Страта с общим весом','Умумий вазнли страта')}
});
const NONINF = new Set(['ncd', 'cancer', 'mental']);
const catLabel = k => ({vpd:T('Вакциноуправляемые','Эмлаш билан бошқариладиган'), resp:T('Респираторные','Респиратор'), food:T('Кишечные и пищевые','Ичак ва озиқ-овқат'), blood:T('Гемоконтактные и ИППП','Қон ва ЖЙИ'), vector:T('Трансмиссивные','Трансмиссив'), zoo:T('Зоонозные','Зооноз'), contact:T('Контактные','Контакт'), amr:T('AMR','AMR'), ncd:T('Неинфекционные (НИЗ)','Юқумли бўлмаган (ЮБК)'), cancer:T('Онкология','Онкология'), mental:T('Психическое здоровье','Руҳий саломатлик')})[k] || k;
const CAT_COLOR = {vpd:'#14b8a6', resp:'#2f7bd8', food:'#c27a12', blood:'#d1433f', vector:'#5b6cd9', zoo:'#1f9d6b', contact:'#a855f7', amr:'#e11d8f', ncd:'#64748b', cancer:'#b45309', mental:'#0891b2'};
const profileById = id => REG.profiles.find(p => p.id === id);
const sourceById = id => REG.sources.find(s => s.id === id);
const pname = p => p ? (S.lang === 'uz' ? p.uz : p.ru) : '';

const ISSUE = (i, type) => {
  const r = i.row !== undefined ? T('строка ', 'қатор ') + (i.row + 2) + ': ' : '';
  const m = {
    empty:T('Файл пуст: нужны заголовки и хотя бы одна строка.','Файл бўш: сарлавҳалар ва камида битта қатор керак.'),
    toomany:T('Больше 50 000 строк.','50 000 қатордан кўп.'),
    emptyhead:T('Есть пустое имя столбца.','Устун номи бўш.'),
    duphead:T('Повторяются имена столбцов.','Устун номлари такрорланган.'),
    missingcol:T(`Нет столбца «${i.a}».`,`«${i.a}» устуни йўқ.`),
    extracol:T(`Лишний столбец «${i.a}» — удалите его.`,`Ортиқча «${i.a}» устуни — ўчиринг.`),
    rowlen:T('Число значений не равно числу заголовков.','Қийматлар сони сарлавҳалар сонига тенг эмас.'),
    label:T('Пустая или недопустимая метка.','Белги бўш ёки яроқсиз.'),
    int:T(`Нужно целое неотрицательное число, получено «${i.a}».`,`Бутун манфий бўлмаган сон керак: «${i.a}».`),
    weight:T(`Вес должен быть числом (десятичная точка), получено «${i.a}».`,`Вазн сон бўлиши керак: «${i.a}».`),
    weight1:T('Вес больше 1.','Вазн 1 дан катта.'),
    dupgroup:T(`Метка группы «${i.a}» повторяется.`,`«${i.a}» гуруҳ белгиси такрорланган.`),
    'pos>tested':T('Положительных больше, чем протестировано.','Мусбатлар текширилганлардан кўп.'),
    min9:T(`Нужно минимум 9 недель, найдено ${i.a}.`,`Камида 9 ҳафта керак, топилгани ${i.a}.`),
    date:T(`Дата «${i.a}» не в формате YYYY-MM-DD.`,`«${i.a}» санаси YYYY-MM-DD форматида эмас.`),
    gap:T(`Нарушен интервал 7 дней перед ${i.a}.`,`${i.a} дан олдин 7 кунлик оралиқ бузилган.`),
    wsum:T(`Сумма весов = ${fmt(i.a, 6)}, должна быть 1 (допуск 1e-8).`,`Вазнлар йиғиндиси = ${fmt(i.a, 6)}, 1 бўлиши керак (1e-8).`),
    zeroden:T('Нулевой знаменатель в страте.','Стратада махраж нолга тенг.')
  };
  return r + (m[i.code] || i.code);
};

function sourcesFor(rep){
  const p = profileById(rep.profile), ids = ['DQA', ...(p ? p.sources : [])];
  if (rep.type === 'weekly' && p && !NONINF.has(p.category)) ids.push('EWAR', 'OTK', 'OTKSTEP');
  if (rep.type === 'amr' && p?.category === 'amr') ids.push('GLASS');
  ids.push(rep.type === 'diagnostic' ? 'STARD' : ['cohort', 'standard'].includes(rep.type) ? 'STROBE' : 'DQA');
  ids.push('DAKIMP', 'UZLAW', 'UZCP', 'UZSAN', 'UZCOM', 'UZREG26', 'UZPD');
  return [...new Set(ids)].map(sourceById).filter(Boolean);
}

/* ---------- interpretation & action plan ---------- */
function interpret(rep){
  const p = profileById(rep.profile), non = p && NONINF.has(p.category), R = rep.results, ty = rep.type;
  const P1 = T('P1 · сегодня (при опасном подозрении — немедленно)', 'P1 · бугун (хавфли шубҳада — дарҳол)'), P2 = T('P2 · в течение 7 дней', 'P2 · 7 кун ичида'), P3 = T('P3 · в течение 30 дней', 'P3 · 30 кун ичида');
  const epi = T('Эпидемиолог', 'Эпидемиолог'), lab = T('Лаборатория / эпидемиолог', 'Лаборатория / эпидемиолог'), data = T('Ответственный за данные', 'Маълумотлар учун масъул');
  const plan = [], out = {plan, findings: [], conclusion: '', tone: 'info', title: '', quality: ''};
  const act = (pr, why, what, who, kpi) => plan.push([pr, why, what, who, kpi]);
  if (ty === 'weekly'){
    const ev = R.filter(x => x.signal !== null), sig = ev.filter(x => x.signal), last = R.at(-1), tot = R.reduce((s, x) => s + x.cases, 0), peak = R.reduce((a, b) => b.cases > a.cases ? b : a);
    out.findings = [
      [T('Динамика', 'Динамика'), T(`${R.length} нед.; всего ${tot} зарегистрированных случаев; максимум ${peak.cases} (${peak.date}).`, `${R.length} ҳафта; жами ${tot} қайд этилган ҳолат; энг кўп ${peak.cases} (${peak.date}).`)],
      [T('Последняя неделя', 'Охирги ҳафта'), last.date + ': ' + T(`${last.cases} случаев; среднее ${fmt(last.expected)}; порог ${fmt(last.threshold, 3)}.`, `${last.cases} ҳолат; ўртача ${fmt(last.expected)}; чегара ${fmt(last.threshold, 3)}.`)],
      [T('Сигналы', 'Сигналлар'), T(`${sig.length} из ${ev.length} оцениваемых недель (первые 8 — базовый период).`, `${ev.length} баҳоланган ҳафтадан ${sig.length} (дастлабки 8 — базавий давр).`)]
    ];
    if (last.signal){
      out.tone = 'alert'; out.title = non ? T('Изменение регистрации (не вспышка)', 'Қайдда ўзгариш (авж олиш эмас)') : T('Превышен исследовательский порог', 'Тадқиқот чегараси ошди');
      out.conclusion = non ? T('Выявлено изменение регистрации неинфекционного заболевания. Проверьте охват, скрининг и кодирование — это не инфекционная вспышка.', 'Юқумли бўлмаган касаллик қайдида ўзгариш. Қамров, скрининг ва кодлашни текширинг — бу юқумли авж олиш эмас.')
        : T('Непроверенный статистический сигнал. Сначала верифицируйте данные и событие; наличие вспышки не установлено.', 'Текширилмаган статистик сигнал. Аввал маълумот ва ҳодисани текширинг; авж олиш тасдиқланмаган.');
      act(P1, T('Сигнал в последней неделе', 'Охирги ҳафтадаги сигнал'), T('Проверить качество регистрации, определение случая и дубли; передать событие на профессиональную оценку.', 'Рўйхатга олиш сифати, ҳолат таърифи ва такрорларни текшириш; воқеани мутахассис баҳосига узатиш.'), epi, T('Решение эпидемиолога зафиксировано', 'Эпидемиолог қарори қайд этилган'));
      act(P2, T('Нужна оценка достоверности', 'Ишончлиликни баҳолаш керак'), T('Сверить с лабораторным подтверждением и источниками данных; оценить полноту отчётов.', 'Лаборатория тасдиғи ва маълумот манбалари билан солиштириш; ҳисоботлар тўлиқлигини баҳолаш.'), lab, T('Доля подтверждённых случаев', 'Тасдиқланган ҳолатлар улуши'));
    } else {
      out.tone = 'calm'; out.title = T('Сигнала нет', 'Сигнал йўқ');
      out.conclusion = T('Исследовательский сигнал не выявлен. Это не доказывает отсутствие опасного события — продолжайте надзор.', 'Тадқиқот сигнали аниқланмади. Бу хавфли ҳодиса йўқлигини исботламайди — назоратни давом эттиринг.');
      act(P3, T('Сигнала нет', 'Сигнал йўқ'), T('Продолжить еженедельный мониторинг; проверять полноту и своевременность поступления данных.', 'Ҳафталик мониторингни давом эттириш; маълумотлар тўлиқлиги ва ўз вақтидалигини текшириш.'), data, T('Доля своевременных отчётов', 'Ўз вақтидаги ҳисоботлар улуши'));
    }
    out.quality = T('Даты последовательны, значения неотрицательны. Неизвестны: полнота отчётов, определение случая, знаменатель населения, сезонность. Заболеваемость на 100 тыс. по одному ряду не выводится.', 'Саналар кетма-кет, қийматлар манфий эмас. Номаълум: ҳисобот тўлиқлиги, ҳолат таърифи, аҳоли махражи, мавсумийлик. Битта қатордан 100 минг ҳисобида касалланиш чиқарилмайди.');
  } else if (ty === 'amr'){
    const hi = R.reduce((a, b) => (b.proportion ?? -1) > (a.proportion ?? -1) ? b : a);
    out.tone = 'info'; out.title = T('Доли рассчитаны', 'Улушлар ҳисобланди');
    out.conclusion = T(`Наибольшая доля положительных — ${hi.group}: ${pct(hi.proportion)}. Это доля среди протестированных, а не распространённость в популяции и не устойчивость к антибиотикам.`, `Мусбатлар энг юқори улуши — ${hi.group}: ${pct(hi.proportion)}. Бу текширилганлар орасидаги улуш, аҳоли орасида тарқалганлик ёки антибиотикка чидамлилик эмас.`);
    out.findings = R.map(r => [r.group, `${fmt(r.positive, 0)} / ${fmt(r.tested, 0)} = ${pct(r.proportion)} (${T('95% ДИ', '95% ИО')} ${ciPct(r.wilson95)})`]);
    act(P2, T('Знаменатель определяет вывод', 'Махраж хулосани белгилайди'), T('До интерпретации проверить уникальность изолятов, стандарт лабораторной интерпретации и знаменатель.', 'Талқиндан олдин изолятлар ягоналигини, лаборатория талқини стандартини ва махражни текшириш.'), lab, T('Доля уникальных изолятов', 'Ягона изолятлар улуши'));
    act(P3, T('Сравнение групп', 'Гуруҳларни солиштириш'), T('Если интервалы не пересекаются — запросить повторную проверку; формального теста в RC13 нет.', 'Оралиқлар кесишмаса — қайта текширув сўраш; RC13 да расмий тест йўқ.'), epi, T('Решение о повторной выборке', 'Қайта танлов бўйича қарор'));
    out.quality = T('Нет дедупликации и клинической интерпретации порогов; нулевой знаменатель даёт «нет оценки».', 'Дедупликация ва чегараларнинг клиник талқини йўқ; махраж нол бўлса «баҳо йўқ».');
  } else if (ty === 'cohort'){
    const r0 = R[0], rr = r0.RR; const sig = rr.ci95[0] !== null && (rr.ci95[0] > 1 || rr.ci95[1] < 1);
    out.tone = sig ? 'alert' : 'info'; out.title = sig ? T('Ассоциация статистически заметна', 'Ассоциация статистик жиҳатдан сезиларли') : T('Совместимо с отсутствием ассоциации', 'Ассоциация йўқлигига мос');
    out.conclusion = T(`RR = ${fmt(rr.estimate)} (95% ДИ ${ci(rr.ci95)}); OR = ${fmt(r0.OR.estimate)} (${ci(r0.OR.ci95)}). ${sig ? 'Интервал не включает 1.' : 'Интервал включает 1 или недоступен.'} Ассоциация не означает причинности.`, `RR = ${fmt(rr.estimate)} (95% ИО ${ci(rr.ci95)}); OR = ${fmt(r0.OR.estimate)} (${ci(r0.OR.ci95)}). ${sig ? 'Оралиқ 1 ни ўз ичига олмайди.' : 'Оралиқ 1 ни ўз ичига олади ёки мавжуд эмас.'} Ассоциация сабабийликни англатмайди.`);
    out.findings = R.map(r => [r.group, T(`риск ${pct(r.risk_exposed)} против ${pct(r.risk_unexposed)}`, `хавф ${pct(r.risk_exposed)} га қарши ${pct(r.risk_unexposed)}`)]);
    act(P2, T('RR/OR — не причинность', 'RR/OR — сабабийлик эмас'), T('Проверить смешивающие факторы, кластерность и пропуски; OR не трактовать как RR.', 'Аралаштирувчи омиллар, кластерлик ва пропусклар текширилсин; OR ни RR деб талқин қилманг.'), epi, T('Список проверенных факторов', 'Текширилган омиллар рўйхати'));
    out.quality = T('Нет поправок на смешивающие факторы, кластерность, пропуски и множественные сравнения.', 'Аралаштирувчи омиллар, кластерлик, пропусклар ва кўп таққослашга тузатиш йўқ.');
  } else if (ty === 'diagnostic'){
    const r0 = R[0]; out.tone = 'info'; out.title = T('Диагностические показатели рассчитаны', 'Диагностик кўрсаткичлар ҳисобланди');
    out.conclusion = T(`Чувствительность ${pct(r0.sensitivity)}, специфичность ${pct(r0.specificity)}, PPV ${pct(r0.ppv)}, NPV ${pct(r0.npv)}. PPV и NPV зависят от распространённости — не переносите их на другую популяцию.`, `Сезгирлик ${pct(r0.sensitivity)}, спецификлик ${pct(r0.specificity)}, PPV ${pct(r0.ppv)}, NPV ${pct(r0.npv)}. PPV ва NPV тарқалганликка боғлиқ — бошқа аҳолига кўчирманг.`);
    out.findings = R.map(r => [r.group, `Se ${pct(r.sensitivity)} · Sp ${pct(r.specificity)}`]);
    act(P2, T('Зависимость от распространённости', 'Тарқалганликка боғлиқлик'), T('Оценить PPV/NPV при реальной распространённости (ползунок на графике).', 'Ҳақиқий тарқалганликда PPV/NPV ни баҳолаш (графикдаги слайдер).'), epi, T('PPV/NPV для целевой популяции', 'Мақсадли аҳоли учун PPV/NPV'));
    out.quality = T('Только полные парные наблюдения с определённым эталоном; доверительные интервалы — только для Se и Sp.', 'Фақат эталони аниқ тўлиқ жуфт кузатувлар; ИО фақат Se ва Sp учун.');
  } else {
    const r0 = R[0]; out.tone = 'info'; out.title = T('Стандартизация выполнена', 'Стандартлаштириш бажарилди');
    out.conclusion = T(`Стандартизованные риски: ${pct(r0.standardized_exposed)} и ${pct(r0.standardized_unexposed)}; RR = ${fmt(r0.RR, 3)}; RD = ${fmt(r0.RD * 100, 1)} п.п. Интервалы не рассчитываются по замыслу метода.`, `Стандартлаштирилган хавфлар: ${pct(r0.standardized_exposed)} ва ${pct(r0.standardized_unexposed)}; RR = ${fmt(r0.RR, 3)}; RD = ${fmt(r0.RD * 100, 1)} п.п. Усул тавсифига кўра оралиқлар ҳисобланмайди.`);
    out.findings = rep.rows.map(r => [r.group, T(`вес ${fmt(r.weight, 3)}; риск ${pct(r.a / (r.a + r.b))} / ${pct(r.c / (r.c + r.d))}`, `вазн ${fmt(r.weight, 3)}; хавф ${pct(r.a / (r.a + r.b))} / ${pct(r.c / (r.c + r.d))}`)]);
    act(P3, T('Выбор стандарта', 'Стандартни танлаш'), T('Обосновать стандартные веса и положительные знаменатели во всех стратах.', 'Стандарт вазнлар ва барча стратадаги мусбат махражларни асослаш.'), epi, T('Документированное обоснование весов', 'Вазнлар асосланган ҳужжат'));
    out.quality = T('Точечные оценки; не доказательство причинности и не автоматическая поправка на все факторы.', 'Нуқтавий баҳолар; сабабийлик исботи ва барча омилларга автоматик тузатиш эмас.');
  }
  act(P3, T('Качество исходных данных', 'Манба маълумотлар сифати'), T('Зафиксировать версию файла и контрольную сумму SHA-256; согласовать малые ячейки с ответственным за данные.', 'Файл версияси ва SHA-256 назорат йиғиндисини қайд этинг; кичик катакчаларни масъул билан келишинг.'), data, T('SHA-256 приложен к отчёту', 'SHA-256 ҳисоботга илова қилинган'));
  return out;
}

/* ---------- report exports ---------- */
const fieldLabel = k => ({date:T('Дата','Сана'), cases:T('Случаи','Ҳолатлар'), expected:T('Среднее 8 нед.','8 ҳафта ўртачаси'), threshold:T('Порог','Чегара'), signal:T('Сигнал','Сигнал'), group:T('Группа','Гуруҳ'), positive:T('Положительные','Мусбат'), tested:T('Тесты','Тестлар'), proportion:T('Доля','Улуш'), wilson95:T('95% ДИ Уилсона','Уилсон 95% ИО')})[k] || k;
const flatVal = v => v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? T('да', 'ҳа') : T('нет', 'йўқ')) : Array.isArray(v) ? v.map(x => x === null ? '' : +Number(x).toPrecision(7)).join(' – ') : typeof v === 'object' ? (v.estimate !== undefined ? `${+Number(v.estimate).toPrecision(7)} (${v.ci95.map(x => x === null ? '—' : +x.toPrecision(7)).join(' – ')})` : JSON.stringify(v)) : typeof v === 'number' ? +v.toPrecision(7) : v;
function reportRows(rep){ const keys = Object.keys(rep.results[0]); return {keys, rows: rep.results.map(r => keys.map(k => flatVal(r[k])))}; }
function exportCSV(rep){ const {keys, rows} = reportRows(rep); download(`epinexph_${rep.type}_${S.lang}_results.csv`, toCSV(keys, rows), 'text/csv;charset=utf-8'); }
function exportJSON(rep){ const {interp, ...clean} = rep; download(`epinexph_${rep.type}_${S.lang}.json`, JSON.stringify({...clean, results: rep.results}, null, 2), 'application/json'); }
function exportHTML(rep){
  const it = rep.interp, {keys, rows} = reportRows(rep), mm = METHOD_META()[rep.type], p = profileById(rep.profile);
  const tb = (hd, rs) => `<table><thead><tr>${hd.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rs.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const ctx = [[T('Статус','Ҳолат'), T('Проект для экспертной проверки','Эксперт текшируви учун лойиҳа')], [T('Метод','Усул'), mm.name], [T('Профиль','Профиль'), p ? pname(p) : T('не выбран','танланмаган')], [T('Территория','Ҳудуд'), rep.ctx.territory || T('не указано','кўрсатилмаган')], [T('Период','Давр'), rep.ctx.period || T('не указано','кўрсатилмаган')], [T('Популяция / охват','Аҳоли / қамров'), rep.ctx.population || T('не указано','кўрсатилмаган')], [T('Источник данных','Маълумот манбаси'), rep.ctx.source || T('не указано','кўрсатилмаган')], [T('Файл','Файл'), rep.fileName || T('введено вручную','қўлда киритилган')], ['SHA-256', rep.sha || '—'], [T('Строк','Қаторлар'), rep.rows.length], [T('Создан','Яратилган'), rep.createdAt]];
  const html = `<!doctype html><html lang="${S.lang === 'uz' ? 'uz-Cyrl' : 'ru'}"><head><meta charset="utf-8"><title>EpiNexPH — ${esc(mm.name)}</title><style>body{font:15px/1.55 system-ui,Segoe UI,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#13293a}h1{font-size:26px}h2{margin-top:28px;border-bottom:2px solid #0a8f8f;padding-bottom:4px}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}th,td{border:1px solid #cfdde3;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eaf4f4}.warn{background:#fff4de;border:1px solid #ecd199;padding:10px 14px;border-radius:8px}.big{font-size:18px;font-weight:700}small{color:#5a7382}</style></head><body>
<p><small>EpiNexPH Dashboard · RC13 engine · ${esc(rep.createdAt)}</small></p><h1>${esc(mm.name)}</h1>
<div class="warn">${T('Исследовательский прототип. Не для клинических решений или официального эпиднадзора. Предложения — проект для проверки специалистом.', 'Тадқиқот прототипи. Клиник қарорлар ёки расмий назорат учун эмас. Таклифлар — мутахассис текшируви учун лойиҳа.')}</div>
<h2>1. ${T('Резюме для руководителя','Раҳбар учун хулоса')}</h2><p class="big">${esc(it.title)}</p><p>${esc(it.conclusion)}</p>
<h2>2. ${T('Ключевые результаты','Асосий натижалар')}</h2>${tb([T('Показатель','Кўрсаткич'), T('Значение','Қиймат')], it.findings)}
<h2>3. ${T('Контекст исследования','Тадқиқот контексти')}</h2>${tb([T('Параметр','Параметр'), T('Значение','Қиймат')], ctx)}
<h2>4. ${T('Метод и качество данных','Усул ва маълумотлар сифати')}</h2><p>${esc(mm.desc)}</p><p>${esc(it.quality)}</p>
<h2>5. ${T('План действий, профилактики и контроля','Чоралар, профилактика ва назорат режаси')}</h2>${tb([T('Приоритет / срок','Устуворлик / муддат'), T('Основание','Асос'), T('Действие','Чора'), T('Ответственный','Масъул'), T('Контроль','Назорат')], it.plan)}
<p><small>${T('Сроки и ответственные — предложения проекта, не нормативы ВОЗ или Узбекистана.', 'Муддатлар ва масъуллар — лойиҳа таклифлари, ЖССТ ёки Ўзбекистон меъёрлари эмас.')}</small></p>
<h2>6. ${T('Источники','Манбалар')}</h2><ul>${sourcesFor(rep).map(s => `<li>[${esc(s.id)}] ${esc(S.lang === 'uz' ? s.uz : s.ru)} — <a href="${esc(s.url)}">${esc(s.url)}</a></li>`).join('')}</ul>
<h2>${T('Приложение: полные результаты','Илова: тўлиқ натижалар')}</h2>${tb(keys.map(fieldLabel), rows)}</body></html>`;
  download(`epinexph_${rep.type}_${S.lang}_report.html`, html, 'text/html;charset=utf-8');
}

/* ---------- state helpers ---------- */
const snapshotKey = () => JSON.stringify([S.wb.type, S.wb.text, S.wb.profile, S.wb.ctx, S.wb.consent, S.lang]);
function parseInput(){
  const w = S.wb, text = w.text.trim();
  if (!text) return {issues: [{code:'empty'}], clean: null, header: [], rows: [], empty: true};
  try {
    let header, rows;
    if (text.startsWith('[')){
      const arr = JSON.parse(text); if (!Array.isArray(arr)) throw new Error('json');
      header = Object.keys(arr[0] || {}); rows = arr.map(o => header.map(k => String(o[k] ?? '')));
    } else ({header, rows} = parseCSV(text));
    return {...validate(w.type, header, rows), header, rows};
  } catch (e){ return {issues: [{code:'label'}], clean: null, header: [], rows: [], parseError: true}; }
}
function runAnalysis(){
  const w = S.wb, pi = parseInput();
  if (!pi.clean) return toast(T('Исправьте ошибки в данных', 'Маълумотлардаги хатоларни тузатинг'), 'err');
  if (!w.consent) return toast(T('Подтвердите отсутствие персональных данных', 'Шахсий маълумотлар йўқлигини тасдиқланг'), 'err');
  const results = calc(w.type, pi.clean), rows = w.type === 'weekly' ? [...pi.clean].sort((a, b) => a.date.localeCompare(b.date)) : pi.clean;
  const sha = w.fileSha || sha256(new TextEncoder().encode(w.text));
  const rep = {release:'RC13 engine', type: w.type, lang: S.lang, createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '), profile: w.profile, ctx: {...w.ctx}, fileName: w.fileName, sha, rows, results, key: snapshotKey()};
  rep.projection = w.type === 'weekly' ? projectNext(results) : null; rep.interp = interpret(rep);
  w.report = rep; w.accepted = {name: w.fileName || T('введено вручную', 'қўлда киритилган'), sha, rows: rows.length, at: rep.createdAt}; w.step = 3;
  renderWorkbench(); toast(T('Анализ выполнен', 'Таҳлил бажарилди')); window.scrollTo({top: 0, behavior: reduced() ? 'auto' : 'smooth'});
}

/* ---------- result visuals ---------- */
function resultVisuals(rep){
  const R = rep.results, ty = rep.type, box = h('div');
  if (ty === 'weekly'){
    const pr = rep.projection, labels = R.map(r => r.date.slice(2)), n = R.length;
    const colors = R.map(r => r.signal ? 'var(--amber)' : 'var(--chart-a)');
    const hasPr = !!pr; if (hasPr) labels.push(pr.date.slice(2));
    const pad = v => hasPr ? [...v, null] : v;
    const ch = timeChart({labels, aria: T('Недельные случаи с порогом', 'Ҳафталик ҳолатлар ва чегара'),
      bars:{values: pad(R.map(r => r.cases)), colors: hasPr ? [...colors, 'transparent'] : colors, name: T('Случаи', 'Ҳолатлар')},
      lines:[{name:T('Среднее 8 нед.', '8 ҳафта ўртачаси'), values: pad(R.map(r => r.expected)), color:'b', tip:'#aab4ff', d:1}, {name:T('Порог', 'Чегара'), values: pad(R.map(r => r.threshold)), color:'d', dash:true, tip:'#ff9b95', d:2}],
      marks: R.map((r, i) => r.signal ? i : -1).filter(i => i >= 0),
      fan: hasPr ? {i: n, from: R.at(-1).cases, median: pr.mean, name: T('Ориентир. следующая неделя', 'Ориентир. кейинги ҳафта'), bands:[{lo: pr.b95[0], hi: pr.b95[1], label:'95%'}, {lo: pr.b80[0], hi: pr.b80[1], label:'80%'}, {lo: pr.b50[0], hi: pr.b50[1], label:'50%'}]} : null});
    box.append(card(T('Недельный ряд, порог и сигналы', 'Ҳафталик қатор, чегара ва сигналлар'), T('Янтарные столбцы — недели выше исследовательского порога. Наведите курсор на график.', 'Сариқ устунлар — тадқиқот чегарасидан юқори ҳафталар. Курсорни графикка олиб боринг.'), ch,
      h('div.legend', h('span', h('i', {style:{background:'var(--chart-a)'}}), T('случаи', 'ҳолатлар')), h('span', h('i', {style:{background:'var(--amber)'}}), T('сигнал', 'сигнал')), h('span', h('i', {style:{background:'var(--chart-b)'}}), T('среднее 8 нед.', '8 ҳафта ўртачаси')), h('span', h('i', {style:{background:'var(--chart-d)'}}), T('порог', 'чегара')), hasPr && h('span', h('i', {style:{background:'var(--chart-b)',opacity:.5}}), T('ориентировочный коридор', 'ориентир коридор'))),
      hasPr && note(T(`Прогноз следующей недели (${pr.date}) — иллюстративная проекция по среднему последних 8 недель с нормальным приближением: ${fmt(pr.mean, 1)} (95%: ${fmt(pr.b95[0], 0)}–${fmt(pr.b95[1], 0)}). Не входит в RC13, не калибрована и не является прогнозом вспышки.`, `Кейинги ҳафта (${pr.date}) прогнози — сўнгги 8 ҳафта ўртачасига асосланган иллюстратив проекция: ${fmt(pr.mean, 1)} (95%: ${fmt(pr.b95[0], 0)}–${fmt(pr.b95[1], 0)}). RC13 га кирмайди, калибрланмаган ва авж олиш прогнози эмас.`)))); 
  } else if (ty === 'amr'){
    box.append(card(T('Доля положительных с интервалом Уилсона', 'Мусбатлар улуши ва Уилсон оралиғи'), T('Планки — 95% интервал неопределённости.', 'Чизиқлар — 95% ноаниқлик оралиғи.'), propBars(R.map((r, i) => ({label: r.group, p: r.proportion, lo: r.wilson95[0], hi: r.wilson95[1], k: r.positive, n: r.tested, color: i % 2 ? 'b' : 'a'})))));
  } else if (ty === 'cohort'){
    R.slice(0, 6).forEach(r => {
      box.append(h('div.grid.g2', card(T('Таблица 2×2: ', '2×2 жадвал: ') + r.group, T('Строки — воздействие; столбцы — исход', 'Қаторлар — таъсир; устунлар — натижа'), matrix2([r.a, r.b, r.c, r.d], {rowLbl:[T('С воздействием', 'Таъсир билан'), T('Без воздействия', 'Таъсирсиз')], colLbl:[T('Случай', 'Ҳолат'), T('Не случай', 'Ҳолат эмас')], labels:['a', 'b', 'c', 'd']}),
        h('div', {style:{marginTop:'14px'}}, propBars([{label:T('С воздействием', 'Таъсир билан'), p: r.risk_exposed, k: r.a, n: r.a + r.b, color:'d'}, {label:T('Без воздействия', 'Таъсирсиз'), p: r.risk_unexposed, k: r.c, n: r.c + r.d, color:'a'}]))),
        card(T('RR и OR (логарифмическая шкала)', 'RR ва OR (логарифмик шкала)'), T('Красная линия — отсутствие ассоциации (1). Янтарный — интервал не включает 1.', 'Қизил чизиқ — ассоциация йўқ (1). Сариқ — оралиқ 1 ни қамрамайди.'), forest([{label:'RR', est: r.RR.estimate, lo: r.RR.ci95[0], hi: r.RR.ci95[1]}, {label:'OR', est: r.OR.estimate, lo: r.OR.ci95[0], hi: r.OR.ci95[1]}]), r.RR.note && note(T('Нулевая ячейка: логарифмический интервал недоступен. Значения не заменены нулём.', 'Нол катакча: логарифмик оралиқ мавжуд эмас. Қийматлар нол билан алмаштирилмаган.')))));
    });
  } else if (ty === 'diagnostic'){
    R.slice(0, 4).forEach(r => {
      const prev0 = (r.a + r.c) / (r.a + r.b + r.c + r.d), sl = h('input.range', {type:'range', min:0.1, max:60, step:0.1, value: +(prev0 * 100).toFixed(1), 'aria-label':T('Распространённость', 'Тарқалганлик')});
      const out = h('div'), cv = h('div');
      const upd = () => { const pv = sl.value / 100, q = ppvNpv(r.sensitivity, r.specificity, pv);
        out.replaceChildren(h('div.row', pill(T('Распространённость ', 'Тарқалганлик ') + fmt(pv * 100, 1) + '%', 'ind'), pill('PPV ' + pct(q.ppv), 'warn'), pill('NPV ' + pct(q.npv), 'ok')));
        const xs = Array.from({length: 61}, (_, i) => i), ps = xs.map(x => ppvNpv(r.sensitivity, r.specificity, Math.max(x, .1) / 100));
        cv.replaceChildren(timeChart({labels: xs.map(x => x + '%'), ticks: 7, h: 230, aria:'PPV/NPV', lines:[{name:'PPV', values: ps.map(p => p.ppv * 100), color:'c', d:1, tip:'#f0b35a'}, {name:'NPV', values: ps.map(p => p.npv * 100), color:'a', d:1, tip:'#4fe0cf'}], vline: Math.min(60, Math.round(pv * 100))})); };
      sl.addEventListener('input', upd); upd();
      box.append(h('div.grid.g2', card(T('Матрица: ', 'Матритса: ') + r.group, T('Тест против эталона', 'Тест ва эталон'), matrix2([r.a, r.b, r.c, r.d], {rowLbl:[T('Тест +', 'Тест +'), T('Тест −', 'Тест −')], colLbl:[T('Эталон +', 'Эталон +'), T('Эталон −', 'Эталон −')], labels:['TP', 'FP', 'FN', 'TN']}),
        h('div.grid.g2', {style:{marginTop:'14px',marginBottom:0}}, gauge(r.sensitivity, {label:T('Чувствительность', 'Сезгирлик'), ciA: r.sensitivity95, color:'a', sub: ciPct(r.sensitivity95)}), gauge(r.specificity, {label:T('Специфичность', 'Спецификлик'), ciA: r.specificity95, color:'b', sub: ciPct(r.specificity95)}))),
        card(T('Что если распространённость другая?', 'Тарқалганлик бошқача бўлса-чи?'), T('Перетащите ползунок: PPV и NPV пересчитываются по формуле Байеса при тех же Se и Sp.', 'Слайдерни суриб кўринг: PPV ва NPV Байес формуласи билан қайта ҳисобланади.'), sl, out, cv, note(T('Допущение: Se и Sp переносятся без изменений; неопределённость параметров не учитывается.', 'Фараз: Se ва Sp ўзгаришсиз кўчади; параметрлар ноаниқлиги ҳисобга олинмайди.')))));
    });
  } else {
    const r = R[0];
    box.append(h('div.grid.g2', card(T('Сырые и стандартизованные риски', 'Хом ва стандартлаштирилган хавфлар'), T('Общий вес приведён к сумме 1.', 'Умумий вазн йиғиндиси 1 га келтирилган.'), propBars([{label:T('Воздействие (станд.)', 'Таъсир (станд.)'), p: r.standardized_exposed, color:'d'}, {label:T('Без воздействия (станд.)', 'Таъсирсиз (станд.)'), p: r.standardized_unexposed, color:'a'}])),
      card(T('Структура стандартных весов', 'Стандарт вазнлар таркиби'), '', stackBar(rep.rows.map((x, i) => ({label: x.group, v: +x.weight.toFixed(4), color: ['var(--chart-a)', 'var(--chart-b)', 'var(--chart-c)', 'var(--chart-d)'][i % 4]}))), h('div', {style:{marginTop:'16px'}}, forest([{label:'RR', est: r.RR}, {label:'RD (п.п.)', est: r.RD * 100}].filter(x => x.est !== null), {log:false, ref:0, fmtv: v => fmt(v, 3)})), note(T('Доверительные интервалы для стандартизованных результатов в RC13 не рассчитываются — по замыслу метода.', 'RC13 да стандартлаштирилган натижалар учун ишонч оралиқлари ҳисобланмайди — усул тавсифига кўра.')))));
  }
  return box;
}

function resultView(rep){
  const it = rep.interp, R = rep.results, wrap = h('div'), stale = rep.key !== snapshotKey();
  if (stale) wrap.append(h('div.sign.alert', h('div.big', {html: icon('alert')}), h('div', h('h3', T('Результат устарел', 'Натижа эскирган')), h('p', T('Вы изменили метод, данные, профиль, контекст или согласие. Перезапустите анализ — прежний отчёт относится к старым входным данным.', 'Усул, маълумот, профиль, контекст ёки розилик ўзгарди. Таҳлилни қайта ишга туширинг — олдинги ҳисобот эски маълумотларга тегишли.')), h('button.btn.sm.pri', {onclick: runAnalysis}, ic('refresh'), T('Пересчитать', 'Қайта ҳисоблаш')))));
  wrap.append(h('div.sign.' + it.tone, h('div.big', {html: icon(it.tone === 'alert' ? 'alert' : it.tone === 'calm' ? 'check' : 'info')}), h('div', h('h3', it.title), h('p', it.conclusion))));
  // KPI row
  const k = h('div.grid.g4');
  if (rep.type === 'weekly'){ const l = R.at(-1), tot = R.reduce((s, x) => s + x.cases, 0); k.append(kpi(T('Записей', 'Ёзувлар'), '', rep.rows.length + T(' нед.', ' ҳафта'), {count: rep.rows.length}), kpi(T('Всего случаев', 'Жами ҳолатлар'), '', T('сумма за период', 'давр йиғиндиси'), {count: tot}), kpi(T('Порог последней недели', 'Охирги ҳафта чегараси'), fmt(l.threshold, 3), T('среднее ', 'ўртача ') + fmt(l.expected, 1), {tone:'ind'}), kpi(T('Последняя неделя', 'Охирги ҳафта'), '', l.signal ? T('СИГНАЛ', 'СИГНАЛ') : T('нет сигнала', 'сигнал йўқ'), {count: l.cases, tone: l.signal ? 'warn' : 'good', spark: R.map(x => x.cases), }));
  } else if (rep.type === 'amr'){ const r = R[0]; k.append(kpi(T('Групп', 'Гуруҳлар'), '', '', {count: R.length}), kpi(T('Тестов всего', 'Жами тестлар'), '', '', {count: R.reduce((s, x) => s + x.tested, 0)}), kpi(T('Максимальная доля', 'Максимал улуш'), pct(Math.max(...R.map(x => x.proportion ?? 0))), '', {tone:'warn'}), kpi(T('Первая группа', 'Биринчи гуруҳ'), pct(r.proportion), ciPct(r.wilson95), {tone:'ind'}));
  } else if (rep.type === 'cohort'){ const r = R[0]; k.append(kpi(T('Риск (воздействие)', 'Хавф (таъсир)'), pct(r.risk_exposed), '', {tone:'bad'}), kpi(T('Риск (без)', 'Хавф (таъсирсиз)'), pct(r.risk_unexposed)), kpi('RR', fmt(r.RR.estimate), ci(r.RR.ci95), {tone:'warn'}), kpi('OR', fmt(r.OR.estimate), ci(r.OR.ci95), {tone:'ind'}));
  } else if (rep.type === 'diagnostic'){ const r = R[0]; k.append(kpi(T('Чувствительность', 'Сезгирлик'), pct(r.sensitivity), ciPct(r.sensitivity95)), kpi(T('Специфичность', 'Спецификлик'), pct(r.specificity), ciPct(r.specificity95), {tone:'ind'}), kpi('PPV', pct(r.ppv), T('зависит от распространённости', 'тарқалганликка боғлиқ'), {tone:'warn'}), kpi('NPV', pct(r.npv), '', {tone:'good'}));
  } else { const r = R[0]; k.append(kpi(T('Станд. риск (воздействие)', 'Станд. хавф (таъсир)'), pct(r.standardized_exposed), '', {tone:'bad'}), kpi(T('Станд. риск (без)', 'Станд. хавф (таъсирсиз)'), pct(r.standardized_unexposed)), kpi('RR', fmt(r.RR, 3), T('без ДИ по замыслу метода', 'усулга кўра ИО йўқ'), {tone:'warn'}), kpi(T('Разность рисков', 'Хавфлар фарқи'), fmt(r.RD * 100, 1) + ' ' + T('п.п.', 'п.п.'), '', {tone:'ind'})); }
  wrap.append(k, resultVisuals(rep));
  const {keys, rows} = reportRows(rep);
  wrap.append(card(T('Все расчёты', 'Барча ҳисоблар'), T('Полная таблица результатов — то, что попадёт в экспорт.', 'Натижаларнинг тўлиқ жадвали — экспортга тушадиган маълумот.'), table(keys.map(fieldLabel), rows.slice(0, 100), {num: keys.map((x, i) => typeof R[0][x] === 'number' ? i : -1).filter(i => i >= 0), rowCls: (r, i) => R[i]?.signal ? 'sig' : ''})));
  wrap.append(h('div.grid.g2', card(T('Ключевые выводы', 'Асосий хулосалар'), '', h('div.stack', it.findings.map(f => h('div', h('b', f[0] + ': '), f[1])))), card(T('Качество и ограничения', 'Сифат ва чекловлар'), '', h('p', it.quality), h('p.muted.small', T('Исследовательский прототип. Нет поправки на кластеризацию, пропуски и систематический отбор. Не для клинических решений или официального эпиднадзора.', 'Тадқиқот прототипи. Кластерлаш, пропуслар ва систематик танловга тузатиш йўқ. Клиник қарорлар ёки расмий назорат учун эмас.')))));
  wrap.append(card(T('План действий, профилактики и контроля', 'Чоралар, профилактика ва назорат режаси'), T('Приоритеты, сроки и роли — предложения проекта для согласования на месте, не нормативы ВОЗ или Узбекистана.', 'Устуворлик, муддат ва роллар — жойида келишиш учун лойиҳа таклифлари, ЖССТ ёки Ўзбекистон меъёрлари эмас.'), table([T('Приоритет / срок', 'Устуворлик / муддат'), T('Основание', 'Асос'), T('Действие', 'Чора'), T('Ответственный', 'Масъул'), T('Контроль', 'Назорат')], it.plan, {cls: 'plan'})));
  const p = profileById(rep.profile);
  wrap.append(h('div.grid.g2', card(T('Контекст и целостность', 'Контекст ва яхлитлик'), '', table([T('Параметр', 'Параметр'), T('Значение', 'Қиймат')], [[T('Профиль', 'Профиль'), p ? pname(p) : '—'], [T('Территория', 'Ҳудуд'), rep.ctx.territory || '—'], [T('Период', 'Давр'), rep.ctx.period || '—'], [T('Популяция / охват', 'Аҳоли / қамров'), rep.ctx.population || '—'], [T('Источник', 'Манба'), rep.ctx.source || '—'], [T('Файл', 'Файл'), rep.fileName || T('вручную', 'қўлда')], ['SHA-256', h('span.mono.small', {style:{wordBreak:'break-all'}}, rep.sha)]])),
    card(T('Источники для профиля', 'Профиль манбалари'), T(`${sourcesFor(rep).length} документов; статус проверки указан в реестре.`, `${sourcesFor(rep).length} ҳужжат; текширув ҳолати реестрда.`), h('div', {style:{maxHeight:'320px',overflow:'auto'}}, sourcesFor(rep).map(s => srcItem(s))))));
  wrap.append(h('div.row.noprint', {style:{margin:'8px 0 24px'}}, h('button.btn.pri', {onclick: () => exportHTML(rep)}, ic('file'), T('Отчёт HTML', 'HTML ҳисобот')), !FRAMED && h('button.btn', {onclick: () => window.print()}, ic('print'), T('Печать / PDF', 'Чоп / PDF')), h('button.btn', {onclick: () => exportCSV(rep)}, ic('table'), T('Результаты CSV', 'Натижалар CSV')), h('button.btn', {onclick: () => exportJSON(rep)}, ic('download'), 'JSON')));
  return wrap;
}

/* ---------- wizard ---------- */
function startDemo(){ const w = S.wb; w.type = 'weekly'; w.text = METHODS.weekly.sample; w.fileName = 'weekly_example.csv'; w.fileSha = ''; w.consent = true; w.profile = 'measles'; w.ctx = {territory:T('Учебный район', 'Ўқув тумани'), period:'2026-01-05 — 2026-03-02', population:T('Не указана', 'Кўрсатилмаган'), source:T('Синтетические данные', 'Синтетик маълумотлар')}; go('upload'); runAnalysis(); }
function renderWorkbench(){
  const root = $('#wb'); if (!root) return; const w = S.wb, mm = METHOD_META();
  const steps = [[1, T('Метод и профиль', 'Усул ва профиль')], [2, T('Данные', 'Маълумот')], [3, T('Результат', 'Натижа')]];
  const wiz = h('div.wiz', steps.flatMap(([n, label], i) => [i ? h('div.bar') : null, h('button' + (w.step === n ? '.on' : '') + (w.step > n || (n === 3 && w.report) ? '.done' : ''), {onclick: () => { if (n === 3 && !w.report) return toast(T('Сначала выполните анализ', 'Аввал таҳлилни бажаринг'), 'err'); w.step = n; renderWorkbench(); }}, h('i', w.step > n ? '✓' : n), label)]));
  const body = h('div');
  if (w.step === 1){
    const grid = h('div.methods', Object.entries(mm).map(([k, m]) => h('button.method.reveal' + (w.type === k ? '.on' : ''), {onclick: () => { if (w.type !== k){ w.type = k; if (!w.text || Object.values(METHODS).some(x => x.sample === w.text)) w.text = ''; } renderWorkbench(); }}, h('div.ic', {html: icon(m.icon)}), h('b', m.name), h('span.small.muted', m.desc), h('code', METHODS[k].cols.join(',')), h('span.small.muted', '1 ' + T('строка', 'қатор') + ' = ' + m.row))));
    const sel = h('select#profile', {onchange: e => { w.profile = e.target.value; }}, h('option', {value: ''}, T('— не выбран (общий анализ) —', '— танланмаган (умумий таҳлил) —')),
      ...Object.keys(CAT_COLOR).map(c => h('optgroup', {label: catLabel(c)}, REG.profiles.filter(p => p.category === c).map(p => h('option', {value: p.id, selected: w.profile === p.id}, pname(p))))));
    const pp = profileById(w.profile);
    body.append(card(T('1. Выберите метод', '1. Усулни танланг'), T('От метода зависят заголовки CSV и вид результата.', 'Усулга қараб CSV сарлавҳалари ва натижа кўриниши ўзгаради.'), grid),
      h('div.grid.g2', card(T('Профиль заболевания (необязательно)', 'Касаллик профили (ихтиёрий)'), T('Подберёт источники и защитит от неверной трактовки (например, инфекционный сценарий для НИЗ).', 'Манбаларни танлайди ва нотўғри талқиндан сақлайди (масалан, ЮБК учун юқумли сценарий).'), h('label.field', T('Заболевание', 'Касаллик'), sel), pp && h('div', {style:{marginTop:'12px'}}, h('div.row', pill(catLabel(pp.category)), pill(T('черновик', 'қоралама'), 'warn')), h('p.small', S.lang === 'uz' ? pp.uz_focus : pp.ru_focus)), NONINF.has(pp?.category) && note(T('Для неинфекционных заболеваний сигнал отражает изменение регистрации, а не вспышку.', 'Юқумли бўлмаган касалликлар учун сигнал қайд ўзгаришини кўрсатади, авж олишни эмас.'))),
        card(T('Не знаете, с чего начать?', 'Нимадан бошлашни билмайсизми?'), T('Загрузите учебный пример «Корь · недельный эпиднадзор» — получите результат за несколько секунд.', '«Қизамиқ · ҳафталик назорат» ўқув намунасини юкланг — бир неча сонияда натижа олинади.'), h('button.btn.pri', {onclick: startDemo}, ic('spark'), T('Показать пример', 'Намунани кўрсатиш')))),
      h('div.row', {style:{justifyContent:'flex-end'}}, h('button.btn.pri', {onclick: () => { w.step = 2; renderWorkbench(); }}, T('Далее: данные', 'Кейинги: маълумот'), ic('arrow'))));
  }
  if (w.step === 2){
    const spec = METHODS[w.type], pi = parseInput(), issuesBox = h('div.issues'), preview = h('div'), analyze = h('button.btn.pri', {onclick: runAnalysis}, ic('play'), T('Анализировать', 'Таҳлил қилиш'));
    const ta = h('textarea#csv', {rows: 9, placeholder: spec.cols.join(',') + '\n…', spellcheck: false, 'aria-label': 'CSV'}); ta.value = w.text;
    const paint = () => {
      const p = parseInput(); issuesBox.replaceChildren(); preview.replaceChildren();
      if (p.empty){ issuesBox.append(h('div.issue.ok', {style:{background:'var(--bg2)',color:'var(--muted)'}}, T('Вставьте данные, перетащите файл или нажмите «Загрузить пример».', 'Маълумотни қўйинг, файлни тортиб келтиринг ёки «Намунани юклаш» тугмасини босинг.'))); }
      else if (p.issues.length){ p.issues.slice(0, 8).forEach(i => issuesBox.append(h('div.issue', h('span', {html: icon('alert'), style:{width:'16px',flex:'none'}}), ISSUE(i, w.type)))); if (p.issues.length > 8) issuesBox.append(h('div.small.muted', T(`…и ещё ${p.issues.length - 8}`, `…ва яна ${p.issues.length - 8}`))); }
      else issuesBox.append(h('div.issue.ok', h('span', {html: icon('check'), style:{width:'16px',flex:'none'}}), T(`Структура верна: ${p.rows.length} строк. Можно анализировать.`, `Тузилма тўғри: ${p.rows.length} қатор. Таҳлил қилиш мумкин.`)));
      if (p.header.length){ const bad = new Set(p.issues.filter(i => i.row !== undefined).map(i => i.row + ':' + (i.col || '')));
        const badRows = new Set(p.issues.filter(i => i.row !== undefined && !i.col).map(i => i.row));
        preview.append(h('div.tw', {style:{maxHeight:'260px'}}, h('table', h('thead', h('tr', h('th', '#'), p.header.map(x => h('th', x)))), h('tbody', p.rows.slice(0, 60).map((r, i) => h('tr', h('td.muted', i + 2), r.map((c, j) => h('td' + (bad.has(i + ':' + p.header[j]) || badRows.has(i) ? '.err' : ''), c))))))), p.rows.length > 60 && h('div.small.muted', T(`Показаны первые 60 из ${p.rows.length} строк.`, `${p.rows.length} қатордан дастлабки 60 таси кўрсатилган.`)));
      }
      analyze.disabled = !(p.clean && w.consent);
    };
    let tm; ta.addEventListener('input', () => { w.text = ta.value; w.fileName = ''; w.fileSha = ''; clearTimeout(tm); tm = setTimeout(paint, 120); });
    const fileIn = h('input', {type:'file', accept:'.csv,.json,.txt,text/csv,application/json', class:'sr', id:'file', onchange: e => readFile(e.target.files[0], ta, paint)});
    const drop = h('div.drop', {ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); readFile(e.dataTransfer.files[0], ta, paint); }},
      h('div.big', {html: icon('upload')}), h('b', T('Перетащите CSV или JSON сюда', 'CSV ёки JSON файлни шу ерга ташланг')), h('div.small.muted', T('UTF-8, до 10 МБ, 1–50 000 строк. XLSX не принимается — сохраните как CSV UTF-8.', 'UTF-8, 10 МБ гача, 1–50 000 қатор. XLSX қабул қилинмайди — CSV UTF-8 сифатида сақланг.')),
      h('div.row', {style:{justifyContent:'center',marginTop:'12px'}}, h('label.btn', {for:'file', tabindex:0, onkeydown: e => e.key === 'Enter' && fileIn.click()}, ic('file'), T('Выбрать файл', 'Файлни танлаш')), h('button.btn', {onclick: () => { w.text = spec.sample; w.fileName = ''; w.fileSha = ''; ta.value = w.text; paint(); toast(T('Загружен учебный пример', 'Ўқув намунаси юкланди')); }}, ic('spark'), T('Загрузить пример', 'Намунани юклаш')), h('button.btn', {onclick: () => download(`${w.type}_template.csv`, spec.sample, 'text/csv;charset=utf-8')}, ic('download'), T('Скачать образец CSV', 'Намуна CSV юклаш')), h('button.btn.ghost', {onclick: () => { w.text = ''; w.fileName = ''; w.fileSha = ''; ta.value = ''; paint(); }}, T('Очистить', 'Тозалаш'))), fileIn);
    const consent = h('label.check' + (w.consent ? '.ok' : ''), h('input', {type:'checkbox', checked: w.consent, onchange: e => { w.consent = e.target.checked; e.target.parentElement.classList.toggle('ok', w.consent); paint(); }}), h('span', h('b', T('Подтверждаю: в файле нет персональных данных. ', 'Тасдиқлайман: файлда шахсий маълумотлар йўқ. '), ), T('ФИО, ПИНФЛ, адресов, идентифицируемых дат. Малые ячейки согласованы с ответственным.', 'ФИО, ПИНФЛ, манзиллар, аниқланувчи саналар. Кичик катакчалар масъул билан келишилган.')));
    const ctxIn = (k, lab, ph) => h('label.field', lab, h('input', {value: w.ctx[k], placeholder: ph, maxlength: 200, oninput: e => { w.ctx[k] = e.target.value; }}));
    body.append(h('div.grid.g21', card(T('2. Данные', '2. Маълумот'), T(`Метод: ${mm[w.type].name}. Заголовки: `, `Усул: ${mm[w.type].name}. Сарлавҳалар: `) + spec.cols.join(', '), drop, h('label.field', {style:{marginTop:'14px'}}, T('Или вставьте / отредактируйте CSV', 'Ёки CSV ни қўйинг / таҳрирланг'), ta), issuesBox, h('div', {style:{marginTop:'12px'}}, preview)),
      h('div.stack', card(T('Контекст', 'Контекст'), T('Попадёт в отчёт. Без персональных сведений.', 'Ҳисоботга киради. Шахсий маълумотларсиз.'), h('div.stack', ctxIn('territory', T('Территория', 'Ҳудуд'), T('Учебный район', 'Ўқув тумани')), ctxIn('period', T('Период наблюдения', 'Кузатув даври'), '2026-01-05 — 2026-03-02'), ctxIn('population', T('Популяция / охват', 'Аҳоли / қамров'), ''), ctxIn('source', T('Источник данных', 'Маълумот манбаси'), T('Синтетические данные', 'Синтетик маълумотлар')))),
        card(T('Согласие и запуск', 'Розилик ва ишга тушириш'), '', consent, h('div.row', {style:{marginTop:'14px'}}, analyze, h('button.btn.ghost', {onclick: () => { w.step = 1; renderWorkbench(); }}, T('Назад', 'Орқага'))), w.accepted && h('p.small.muted', {style:{marginTop:'12px'}}, T('Последний принятый: ', 'Охирги қабул қилинган: '), h('b', w.accepted.name), ` · ${w.accepted.rows} ${T('строк', 'қатор')} · SHA ${w.accepted.sha.slice(0, 10)}…`)))));
    paint();
  }
  if (w.step === 3){
    if (!w.report) body.append(h('div.empty', T('Результата пока нет.', 'Натижа ҳали йўқ.'), h('div', {style:{marginTop:'12px'}}, h('button.btn.pri', {onclick: () => { w.step = 2; renderWorkbench(); }}, T('К данным', 'Маълумотга')))));
    else body.append(h('div.row.noprint', {style:{marginBottom:'14px'}}, h('button.btn', {onclick: () => { w.step = 2; renderWorkbench(); }}, ic('table'), T('Изменить данные', 'Маълумотни ўзгартириш')), h('button.btn', {onclick: () => { w.step = 1; renderWorkbench(); }}, T('Сменить метод', 'Усулни алмаштириш')), pill(mm[w.report.type].name, 'ind'), pill(w.report.createdAt, 'gray')), resultView(w.report));
  }
  root.replaceChildren(wiz, body); observeReveal(root); runCounters(root);
}
function readFile(f, ta, paint){
  if (!f) return; const w = S.wb;
  if (/\.xlsx?$/i.test(f.name)) return toast(T('XLSX на вход не принимается. Сохраните как CSV UTF-8.', 'XLSX қабул қилинмайди. CSV UTF-8 сифатида сақланг.'), 'err', 5000);
  if (f.size > 10 * 1024 * 1024) return toast(T('Файл больше 10 МБ', 'Файл 10 МБдан катта'), 'err');
  const fr = new FileReader();
  fr.onload = () => { const buf = new Uint8Array(fr.result); w.fileSha = sha256(buf); w.fileName = f.name; w.text = new TextDecoder('utf-8').decode(buf); ta.value = w.text; paint(); toast(T(`Файл принят: ${f.name}`, `Файл қабул қилинди: ${f.name}`)); };
  fr.readAsArrayBuffer(f);
}
function pageUpload(){ const el = h('div', h('div#wb')); queueMicrotask(renderWorkbench); return el; }
