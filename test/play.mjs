// Plays Cookies end to end in headless Chromium: desktop (mouse), phone (390x844, touch) and keyboard only.
//   node test/play.mjs [--shots DIR]        needs Playwright with Chromium
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve, chromium, DEVICES } from './lib/browser.mjs';
import { solvers, keyboardSolvers, tabTo } from './lib/solve.mjs';
import { data } from './lib/load.mjs';

const levels = data('levels');
const at = process.argv.indexOf('--shots');
const SHOTS = at > 0 ? process.argv[at + 1] : null;
// AXE: path to axe.min.js (npm i axe-core somewhere) to check every screen against WCAG A/AA.
const { AXE } = process.env;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function look(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(sw <= iw, `${name}: sideways scroll (${sw} > ${iw})`);
  if (AXE) {
    await page.addScriptTag({ path: AXE });
    const bad = await page.evaluate(async () => (await axe.run({ exclude: ['#ddgd-version', '#toast'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations
      .map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(bad, [], `${name}: accessibility`);
  }
}

async function playLevel(page, tag, level) {
  const touch = tag === 'phone';
  const keyboard = tag === 'keyboard';
  for (let n = 1; !(await page.locator('.exit').count()); n++) {
    assert.ok(n < 40, 'run never ended');
    if (await page.locator('.trap-layer').count()) {
      const { trap, trick } = await page.locator('.trap-layer').evaluate(el => ({ ...el.dataset }));
      await look(page, `${tag}-${level}-${String(n).padStart(2, '0')}-${trap}`);
      page.midTrap = label => look(page, `${tag}-${level}-${String(n).padStart(2, '0')}-${trap}-${label}`); // extra frame mid-solve
      await (keyboard ? keyboardSolvers : solvers)[trick](page, touch);
      await page.waitForFunction(old => document.querySelector('.trap-layer')?.dataset.trap !== old, trap, { timeout: 12000 });
    } else {
      if (keyboard) { await tabTo(page, '.continue'); await page.keyboard.press('Enter'); }
      else await page.locator('.continue:visible').click();
      await page.waitForSelector('.trap-layer, .exit', { state: 'attached' });
    }
  }
  await look(page, `${tag}-${level}-exit`);
  assert.match(await page.innerText('.exit .time'), /\d+:\d\d/);
}

async function open(browser, base, tag, beaten) {
  const context = await browser.newContext({ ...DEVICES[tag], permissions: ['clipboard-read', 'clipboard-write'] });
  if (beaten) await context.addInitScript(b => localStorage.getItem('cookies.v1.progress') || localStorage.setItem('cookies.v1.progress', JSON.stringify({ beaten: b, introSeen: true })), beaten);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(base);
  return { page, finish: async () => { assert.deepEqual(errors, [], `${tag} console errors`); await context.close(); } };
}

// First visit: no level select, straight into level 1, no skipping ahead. Beating it unlocks the level select for good.
async function firstVisit(browser, base, tag) {
  const { page, finish } = await open(browser, `${base}#exit`, tag);
  await page.waitForSelector('.intro');
  await look(page, `${tag}-intro`);
  if (tag === 'keyboard') { await tabTo(page, '.intro .btn'); await page.keyboard.press('Enter'); }
  else await page.locator('.intro .btn').click();
  await page.waitForSelector('.trap-layer[data-trap]', { state: 'attached' });
  // Hints: three, one at a time, and using them marks the page in the share line.
  await page.locator('.hint-btn').click();
  for (let i = 0; i < 2; i++) await page.locator('.hint-foot button').first().click();
  await look(page, `${tag}-hint`);
  assert.match(await page.innerText('.hint-panel p'), /^3\/3: /);
  await page.locator('.hint-foot button').last().click();
  assert.equal(await page.evaluate(() => location.hash), `#${levels[0].pages[0]}`, 'skipping to #exit should bounce to the first page');
  await playLevel(page, tag, levels[0].id);
  await page.locator('.copy').click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Cookies BestNews™ · \d+:\d\d · 💡🍪{4} http/u);
  await page.locator('.to-home').click();
  await page.reload();
  await page.waitForSelector('.newtab');
  await look(page, `${tag}-select`);
  assert.ok(await page.locator('.ddgd-quit').isVisible(), 'title screen needs a Quit link');
  await page.locator('.how').click();
  await look(page, `${tag}-howto`);
  await page.locator('.howto .btn').click();
  await page.locator('.open-settings').click();
  await page.locator('.settings .btn', { hasText: 'Text size' }).click();
  await page.locator('.settings .btn', { hasText: 'Sound' }).click();
  await look(page, `${tag}-settings`);
  await page.locator('.settings .btn', { hasText: 'Done' }).click();
  await page.reload();
  await page.waitForSelector('.newtab');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-scale')), '1.15', 'settings must survive a reload');
  await look(page, `${tag}-select-large`);
  for (const [i, level] of levels.entries()) assert.equal(await page.locator(`[data-level="${level.id}"]`).isEnabled(), i <= 1, `${level.id}: wrong lock state`);
  await finish();
}

async function laterLevel(browser, base, tag, i) {
  const { page, finish } = await open(browser, base, tag, Object.fromEntries(levels.slice(0, i).map(l => [l.id, true])));
  await page.locator(`[data-level="${levels[i].id}"]`).click();
  await page.waitForSelector('.trap-layer', { state: 'attached' });
  await playLevel(page, tag, levels[i].id);
  await page.locator('.to-home').click();
  assert.match(await page.locator(`[data-level="${levels[i].id}"] .tile-state`).innerText(), /Escaped in/);
  if (levels[i + 1]) assert.ok(await page.locator(`[data-level="${levels[i + 1].id}"]`).isEnabled(), 'beating a level opens the next');
  await finish();
}

async function dailyRun(browser, base, tag) {
  const { page, finish } = await open(browser, base, tag, { [levels[0].id]: true });
  await page.locator('.daily').click();
  await page.waitForSelector('.trap-layer', { state: 'attached' });
  await playLevel(page, tag, 'daily');
  assert.match(await page.innerText('.share-line'), /^Cookies \d{4}-\d\d-\d\d · \d+:\d\d · 🍪{5} http/u);
  await page.locator('.to-home').click();
  assert.match(await page.innerText('.daily .tile-state'), /Escaped in/);
  await finish();
}

// HUB_DIR: folder with the hub's ddgd-menu.js and ddgd-version.js, to test with the real pause menu.
const hub = process.env.HUB_DIR;
// GAME_DIR: play a built copy (e.g. dist/itch) instead of the repo.
const server = await serve(process.env.GAME_DIR, hub ? { '/ddgd-menu.js': `${hub}/ddgd-menu.js`, '/ddgd-version.js': `${hub}/ddgd-version.js` } : {});
const browser = await chromium.launch();
try {
  const jobs = Object.keys(DEVICES).flatMap(tag => [
    [`${tag} first visit`, () => firstVisit(browser, server.url, tag)],
    ...levels.slice(1).map((l, i) => [`${tag} ${l.id}`, () => laterLevel(browser, server.url, tag, i + 1)]),
    [`${tag} daily`, () => dailyRun(browser, server.url, tag)],
  ]);
  const results = [];
  const worker = async () => {
    for (let job; (job = jobs.shift());) {
      const [name, fn] = job;
      await fn().then(() => results.push(`ok    ${name}`), e => { process.exitCode = 1; results.push(`FAIL  ${name}: ${e.stack}`); });
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(results.sort().join('\n'));
} finally {
  await browser.close();
  server.close();
}
