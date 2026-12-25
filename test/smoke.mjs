// Browsertest: startet das gebaute Spiel und spielt Begegnung, Tagesaufgabe, Laden, Buch und Eltern-Menü durch.
// Aufruf: npm run test:browser   (braucht Playwright mit Chromium)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch (e) { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const shots = process.env.SHOTS;
const browser = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('file://' + path.resolve('index.html') + '?mute&nosw&q=low');
await page.waitForSelector('html[data-ready="1"]', { timeout: 120000 });
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
const step = (s) => console.log('✓', s);

await page.evaluate(() => { HM.state.avatar = 0; HM.state.seenIntro = true; return HM.enterWorld(); });
await page.waitForFunction(() => !HM.busy);

// spielt die laufende Begegnung durch: alles antippen, bis die Karte kommt und die Welt zurück ist
async function solve(label) {
  const t0 = Date.now(); let traced = false, shotKinds = new Set();
  await page.waitForFunction(() => HM.mode === 'arena', null, { timeout: 30000 });
  while (Date.now() - t0 < 240000) {
    const kind = await page.evaluate(() => {
      const vis = (s) => { const e = document.querySelector(s); return e && e.offsetParent !== null; };
      if (HM.mode === 'world') return 'done';
      if (vis('#cardOk')) { document.querySelector('#cardOk').click(); return 'card'; }
      if (document.querySelector('#traceBox')) { HM.enc()?.testWin?.(); return 'trace'; }
      if (document.querySelector('#throwHint')) { window.dispatchEvent(new PointerEvent('pointerdown')); return 'throw'; }
      document.querySelectorAll('#game .opt:not(.gone):not(.used):not(.right)').forEach((b) => b.click());
      document.querySelectorAll('#game .bub').forEach((b) => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      return document.querySelector('.bub') ? 'pop' : document.querySelector('.opt') ? 'choice' : 'wait';
    });
    if (kind === 'done') return step(label);
    if (!shotKinds.has(kind) && kind !== 'wait') { shotKinds.add(kind); await shot(`${label}-${kind}`); }
    await page.waitForTimeout(400);
  }
  throw new Error(label + ': nicht fertig geworden');
}

await page.evaluate(() => { HM.encounter(0); });
await solve('begegnung');
assert.deepEqual(await page.evaluate(() => HM.state.caught), [0]);

await page.evaluate(() => { HM.catchAll(6); });
assert.equal(await page.isVisible('#bDaily'), true);
await shot('welt');
const before = await page.evaluate(() => HM.state.stars);
await page.click('#bDaily', { force: true });
await solve('tagesaufgabe');
assert.equal(await page.isVisible('#bDaily'), false);
assert.ok(await page.evaluate((b) => HM.state.stars >= b + 8, before));
assert.ok(await page.evaluate(() => Object.keys(HM.state.stats).length >= 3));
step('Tagesaufgabe gibt Sterne, merkt den Lernstand und verschwindet');

await page.evaluate(() => { HM.state.stars = 30; });
await page.click('#stars');
await shot('laden');
await page.locator('.item').nth(1).click(); // Blumenkranz (25)
assert.deepEqual(await page.evaluate(() => [HM.state.hat, HM.state.stars]), ['flowers', 5]);
await page.locator('.item').nth(4).click(); // Krone: zu teuer
assert.equal(await page.evaluate(() => HM.state.stars), 5);
await shot('laden-gekauft');
await page.click('#shClose');
await page.waitForTimeout(1500);
await shot('welt-mit-hut');
step('Sternenladen: kaufen, zu teuer wird abgelehnt');

// Laut-Spiel aus dem Buch, Doppeltipp startet nur eine Begegnung
await page.evaluate(() => { HM.speech.on = true; }); // Laut-Spiel gibt es nur mit Stimme
await page.click('#bBook');
await page.locator('.lc').nth(1).click();
await shot('buch');
await page.evaluate(() => { const b = document.querySelector('#dSounds'); b.click(); b.click(); });
await page.waitForSelector('#game .opt', { timeout: 30000 });
await shot('laut-spiel');
for (let n = 0; n < 200 && !(await page.isVisible('#detail')); n++) {
  await page.evaluate(() => { const c = document.querySelector('#cardOk'); if (c?.offsetParent) c.click(); document.querySelectorAll('#game .opt:not(.gone):not(.right)').forEach((b) => b.click()); });
  await page.waitForTimeout(400);
}
assert.equal(await page.isVisible('#detail'), true);
step('Laut-Spiel aus dem Buch');
await page.click('#dForms');
await page.waitForSelector('#game .opt', { timeout: 30000 });
await shot('formen');
for (let n = 0; n < 200 && !(await page.isVisible('#detail')); n++) {
  await page.evaluate(() => { const c = document.querySelector('#cardOk'); if (c?.offsetParent) c.click(); document.querySelectorAll('#game .opt:not(.gone):not(.right)').forEach((b) => b.click()); });
  await page.waitForTimeout(400);
}
assert.equal(await page.isVisible('#detail'), true);
step('Formen-Spiel aus dem Buch');
await page.click('#detBack');
assert.equal(await page.locator('.sticker').count(), 7);
await shot('sticker');
await page.click('#bookBack');

// Eltern-Menü und Pause-Erinnerung
await page.evaluate(() => { const b = document.querySelector('#bParent'); b.dispatchEvent(new PointerEvent('pointerdown')); });
await page.waitForSelector('#parent:not(.hide)');
assert.equal(await page.locator('.mgrid span').count(), 28);
await page.click('#pExport', { force: true });
assert.match(await page.inputValue('#pCode'), /^HARFI1\./);
await page.locator('.mgrid').scrollIntoViewIfNeeded();
await shot('eltern');
step('Eltern-Menü mit Lernstand und Sicherungscode');

// Hochformat (Handy): Anzeige darf sich nicht überlappen
await page.click('#pClose');
await page.setViewportSize({ width: 390, height: 780 });
await page.evaluate(() => { HM.state.daily = ''; HM.catchAll(6); });
await page.waitForTimeout(1500);
await shot('handy');

// vier Antworten (Insel 4) passen auf ein schmales Handy
await page.evaluate(() => { HM.encounter(12); });
await page.waitForSelector('#game .opt', { timeout: 60000 });
await page.waitForTimeout(800);
const boxes = await page.locator('#game .opt').evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
assert.equal(boxes.length, 4);
assert.ok(boxes.every(([l, r]) => l >= 0 && r <= 390), JSON.stringify(boxes));
await shot('handy-antworten');
await page.click('#bExit');
step('Vier Antworten passen aufs Handy');

assert.deepEqual(errors, []);
await browser.close();
console.log('Alles bestanden.');
