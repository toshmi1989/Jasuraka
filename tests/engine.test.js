// Control values come from the RC13 manual check (EpiNexPH_RC13_Manual_Check_RU_UZ.md).
const assert = require('assert');
const E = require('../src/js/10-engine.js');
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const run = (type, text) => { const p = E.parseCSV(text); const v = E.validate(type, p.header, p.rows); assert.deepStrictEqual(v.issues, []); return E.calc(type, v.clean); };

t('weekly: 9 weeks, 134 cases, mean 13, threshold 16.9279, signal', () => {
  const r = run('weekly', E.METHODS.weekly.sample), last = r.at(-1);
  assert.strictEqual(r.reduce((s, x) => s + x.cases, 0), 134);
  assert.strictEqual(last.cases, 30); assert.strictEqual(last.expected, 13);
  near(last.threshold, 16.927922024247863); assert.strictEqual(last.signal, true);
  assert.strictEqual(r[7].signal, null);
});
t('amr: 12/100 and 25/100 with Wilson', () => {
  const r = run('amr', E.METHODS.amr.sample);
  near(r[0].proportion, .12); near(r[1].proportion, .25);
  near(r[0].wilson95[0], .07, .005); near(r[0].wilson95[1], .198, .005);
  near(r[1].wilson95[0], .17545211362287852); near(r[1].wilson95[1], .34304463548061337);
});
t('cohort: RR 2.0 (1.1489–3.4817), OR 2.4286 (1.2110–4.8704)', () => {
  const r = run('cohort', E.METHODS.cohort.sample)[0];
  near(r.RR.estimate, 2); near(r.RR.ci95[0], 1.148866, 1e-6); near(r.RR.ci95[1], 3.481694, 1e-6);
  near(r.OR.estimate, 2.428571, 1e-6); near(r.OR.ci95[0], 1.210984, 1e-6); near(r.OR.ci95[1], 4.870387, 1e-6);
});
t('diagnostic: Se 80, Sp 90, PPV 88.89, NPV 81.82', () => {
  const r = run('diagnostic', E.METHODS.diagnostic.sample)[0];
  near(r.sensitivity, .8); near(r.specificity, .9); near(r.ppv, 8/9); near(r.npv, 9/11);
});
t('standardization: 18% / 11%, RR 1.636, RD 7 pp', () => {
  const r = run('standard', E.METHODS.standard.sample)[0];
  near(r.standardized_exposed, .18); near(r.standardized_unexposed, .11); near(r.RR, 1.636364, 1e-6); near(r.RD, .07);
});
t('validation rejects positive > tested', () => {
  const p = E.parseCSV('group,positive,tested\nA,101,100'); const v = E.validate('amr', p.header, p.rows);
  assert.ok(v.issues.some(i => i.code === 'pos>tested' && i.row === 0));
});
t('validation: weekly gap, <9 rows, bad weights, duplicates, extra column', () => {
  let p = E.parseCSV('date,cases\n2026-01-05,1\n2026-01-19,2'); assert.ok(E.validate('weekly', p.header, p.rows).issues.some(i => i.code === 'min9'));
  const rows = ['date,cases']; for (let i = 0; i < 9; i++) rows.push(new Date(Date.UTC(2026, 0, 5 + 7 * i + (i === 5 ? 7 : 0))).toISOString().slice(0, 10) + ',5');
  p = E.parseCSV(rows.join('\n')); assert.ok(E.validate('weekly', p.header, p.rows).issues.some(i => i.code === 'gap'));
  p = E.parseCSV('group,a,b,c,d,weight\nX,1,1,1,1,0.5\nY,1,1,1,1,0.4'); assert.ok(E.validate('standard', p.header, p.rows).issues.some(i => i.code === 'wsum'));
  p = E.parseCSV('group,a,b,c,d\nX,1,1,1,1\nX,1,1,1,1'); assert.ok(E.validate('cohort', p.header, p.rows).issues.some(i => i.code === 'dupgroup'));
  p = E.parseCSV('group,a,b,c,d,zzz\nX,1,1,1,1,3'); assert.ok(E.validate('cohort', p.header, p.rows).issues.some(i => i.code === 'extracol'));
});
t('semicolon CSV, BOM and decimal comma in weights', () => {
  const r = run('standard', '\uFEFFgroup;a;b;c;d;weight\nYoung;10;90;5;95;0,6\nOlder;30;70;20;80;0,4');
  near(r[0].standardized_exposed, .18);
});
t('zero cells give null CI, never zero', () => {
  const r = run('cohort', 'group,a,b,c,d\nX,0,10,5,5')[0]; assert.strictEqual(r.RR.ci95[0], null); assert.strictEqual(r.RR.estimate, 0);
});
t('sha256 matches known vectors', () => {
  assert.strictEqual(E.sha256(new Uint8Array(0)), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.strictEqual(E.sha256(new TextEncoder().encode('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const big = new Uint8Array(1000).fill(97);
  assert.strictEqual(E.sha256(big), require('crypto').createHash('sha256').update(big).digest('hex'));
});
t('manual SHA-256 of the weekly template matches the evidence pack', () => {
  const fs = require('fs'), p = __dirname + '/../docs/source/weekly_ru_template.csv';
  if (fs.existsSync(p)) assert.strictEqual(E.sha256(fs.readFileSync(p)), '7324289e5f7fea6de45aaff3d0062e25826d41afdf3e9f1d34bcee00c4e677ab');
});
t('SEIR matches RC5 kernel trajectory within 0.5 (illustrative what-if) (S 967.357, I 11.861)', () => {
  const o = E.seir({beta:.25, sigma:.2, gamma:.1, S:970, E:15, I:10, R:5});
  near(o[1].S, 967.3573609116291, 0.05); near(o[1].I, 11.860854732048987, 0.05); near(o[30].I, 93.905, 0.5); assert.strictEqual(o.length, 31);
});
t('ppv/npv at prevalence', () => { const r = E.ppvNpv(.9, .95, .01); near(r.ppv, .15384615384615, 1e-9); near(r.npv, .9989378651, 1e-9); });
t('projection exists for >=8 weeks and is non-negative', () => {
  const r = E.projectNext(run('weekly', E.METHODS.weekly.sample)); assert.ok(r.b95[0] >= 0 && r.b95[1] > r.mean);
});
console.log(`\n${n} tests passed`);
