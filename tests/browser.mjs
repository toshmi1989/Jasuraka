// Browser acceptance: opens dist index.html from file://, visits ALL 10 routes in RU and UZ,
// runs the demo flow, a bad upload, theme toggle and fails on any console/page error.
// Usage: node tests/browser.mjs [outDir]   (requires Playwright + Chromium)
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.resolve(here, '..', 'index.html');
const out = process.argv[2] || path.resolve(here, 'shots');
fs.mkdirSync(out, { recursive: true });
const ROUTES = ['overview', 'map', 'upload', 'held', 'cho', 'gordis', 'rothman', 'library', 'national', 'updates', 'validation'];
const errors = []; let checks = 0;
const ok = (c, m) => { checks++; if (!c) { errors.push('ASSERT: ' + m); console.log('✕', m); } else console.log('✓', m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.goto(url);

for (const lang of ['ru', 'uz']) {
  await page.evaluate(l => localStorage.setItem('epx.lang', JSON.stringify(l)), lang);
  for (const r of ROUTES) {
    await page.goto(url + '#' + r); await page.reload();
    await page.waitForTimeout(450);
    const h1 = await page.textContent('#t-title');
    const len = (await page.textContent('#view')).trim().length;
    ok(h1 && len > 150, `${lang}/${r}: title "${h1}" and ${len} chars of content`);
    if (lang === 'ru') { await page.screenshot({ path: path.join(out, `${r}.png`), fullPage: true }); }
  }
}
await page.evaluate(() => localStorage.setItem('epx.lang', '"ru"'));

// demo flow
await page.goto(url + '#/overview'); await page.reload(); await page.waitForTimeout(300);
await page.click('text=Попробовать за 10 секунд'); await page.waitForTimeout(1600);
ok(await page.isVisible('.sign.alert'), 'demo: weekly signal banner shown');
ok((await page.textContent('#view')).includes('16,928'), 'demo: threshold 16,928 present');
await page.screenshot({ path: path.join(out, 'result-weekly.png'), fullPage: true });
// export downloads
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Результаты CSV')]);
ok(/results\.csv$/.test(dl.suggestedFilename()), 'export: CSV download ' + dl.suggestedFilename());
const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('text=Отчёт HTML')]);
ok(/report\.html$/.test(dl2.suggestedFilename()), 'export: HTML report download');

// stale detection: change context → banner
await page.click('text=Изменить данные'); await page.waitForTimeout(200);
await page.fill('input[placeholder="Учебный район"]', 'Другой район');
await page.click('.wiz button:has-text("Результат")'); await page.waitForTimeout(300);
ok(await page.isVisible('text=Результат устарел'), 'stale: report flagged after context change');

// bad upload highlights
await page.goto(url + '#/upload'); await page.reload(); await page.waitForTimeout(200);
await page.click('.method:has-text("Доли положительных")'); await page.click('text=Далее: данные'); await page.waitForTimeout(200);
await page.fill('#csv', 'group,positive,tested\nA,101,100\nA,5,10');
await page.waitForTimeout(400);
ok(await page.isVisible('.issue'), 'bad csv: issues listed');
ok(await page.locator('td.err').count() > 0, 'bad csv: offending cell highlighted');
ok(await page.locator('button:has-text("Анализировать")').isDisabled(), 'bad csv: analyze disabled');
await page.screenshot({ path: path.join(out, 'bad-upload.png') });

// real file upload via input + sha
const tmp = path.join(out, 'w.csv'); fs.writeFileSync(tmp, 'date,cases\n2026-01-05,12\n2026-01-12,14\n2026-01-19,11\n2026-01-26,13\n2026-02-02,15\n2026-02-09,12\n2026-02-16,14\n2026-02-23,13\n2026-03-02,30');
await page.click('text=Назад'); await page.click('.method:has-text("Недельный")'); await page.click('text=Далее: данные');
await page.setInputFiles('#file', tmp); await page.waitForTimeout(400);
await page.check('.check input'); await page.click('button:has-text("Анализировать")'); await page.waitForTimeout(1200);
ok((await page.textContent('#view')).includes('7324289e5f7fea6de45aaff3d0062e25826d41afdf3e9f1d34bcee00c4e677ab'), 'upload: SHA-256 equals audit-pack value');

// SEIR sliders + diagnostics slider
await page.goto(url + '#/held'); await page.reload(); await page.waitForTimeout(500);
await page.locator('input[type=range]').first().fill('0.5'); await page.waitForTimeout(300);
ok(await page.locator('text=ваш сценарий').count() > 0 || await page.locator('text=иллюстративный пересчёт').count() > 0, 'held: SEIR what-if recalculates');
await page.selectOption('select.inp', 'elevated'); await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, 'held-elevated.png'), fullPage: true });

// validation self-test
await page.goto(url + '#/validation'); await page.reload(); await page.waitForTimeout(300);
await page.click('text=Запустить проверки'); await page.waitForTimeout(1800);
ok(await page.locator('.issue.ok').count() === 10, 'validation: all 10 in-browser checks pass (got ' + await page.locator('.issue.ok').count() + ')');

// palette + theme + library drawer
await page.keyboard.press('Control+k'); await page.keyboard.type('корь'); await page.waitForTimeout(200);
ok(await page.locator('#cmdlist li').count() > 0, 'palette: results for "корь"');
await page.keyboard.press('Enter'); await page.waitForTimeout(700);
ok(await page.locator('.drawer.on').count() === 1, 'palette → library drawer opens');
await page.screenshot({ path: path.join(out, 'drawer.png') });
await page.keyboard.press('Escape');
await page.click('#themebtn'); await page.waitForTimeout(300);
ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'theme: dark applied');
await page.goto(url + '#/held'); await page.waitForTimeout(900);
await page.screenshot({ path: path.join(out, 'held-dark.png'), fullPage: false });

// mobile
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mp = await m.newPage(); mp.on('pageerror', e => errors.push('MOBILE PAGEERROR: ' + e.message));
await mp.goto(url + '#/overview'); await mp.waitForTimeout(700);
await mp.screenshot({ path: path.join(out, 'mobile-overview.png') });
await mp.goto(url + '#/upload'); await mp.waitForTimeout(500);
const sw = await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
ok(sw, 'mobile: no horizontal overflow on upload');

await browser.close();
console.log(`\n${checks} checks, ${errors.length} problems`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
