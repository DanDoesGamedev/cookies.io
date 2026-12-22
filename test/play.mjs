// Plays Cookies end to end in headless Chromium: desktop (mouse + keyboard) and phone (390x844, touch).
//   node test/play.mjs [--shots DIR]        needs Playwright with Chromium
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve, chromium, DEVICES } from './lib/browser.mjs';
import { solvers } from './lib/solve.mjs';
import { data } from './lib/load.mjs';

const levels = data('levels');
const at = process.argv.indexOf('--shots');
const SHOTS = at > 0 ? process.argv[at + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function look(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(sw <= iw, `${name}: sideways scroll (${sw} > ${iw})`);
}

async function playLevel(page, tag, level) {
  const touch = tag === 'phone';
  for (let n = 1; !(await page.locator('.exit').count()); n++) {
    assert.ok(n < 40, 'run never ended');
    if (await page.locator('.trap-layer').count()) {
      const { trap, trick } = await page.locator('.trap-layer').evaluate(el => ({ ...el.dataset }));
      await look(page, `${tag}-${level}-${String(n).padStart(2, '0')}-${trap}`);
      page.midTrap = label => look(page, `${tag}-${level}-${String(n).padStart(2, '0')}-${trap}-${label}`); // extra frame mid-solve
      await solvers[trick](page, touch);
      await page.waitForFunction(old => document.querySelector('.trap-layer')?.dataset.trap !== old, trap);
    } else {
      await page.locator('.continue:visible').click();
      await page.waitForSelector('.trap-layer, .exit', { state: 'attached' });
    }
  }
  await look(page, `${tag}-${level}-exit`);
  assert.match(await page.innerText('.exit .time'), /\d+:\d\d/);
}

async function run(browser, base, tag) {
  const page = await (await browser.newContext(DEVICES[tag])).newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));

  // First visit: no level select, straight into level 1, and no skipping ahead.
  await page.goto(`${base}#exit`);
  await page.waitForSelector('.trap-layer', { state: 'attached' });
  assert.equal(await page.evaluate(() => location.hash), `#${levels[0].pages[0]}`, 'skipping to #exit should bounce to the first page');
  await playLevel(page, tag, levels[0].id);

  // Beating level 1 unlocks the level select, and it greets you on every load from now on.
  await page.locator('.to-home').click();
  await page.goto(`${base}#exit`);
  await page.reload();
  await page.waitForSelector('.newtab');
  await look(page, `${tag}-select`);
  assert.ok(await page.locator('.ddgd-quit').isVisible(), 'title screen needs a Quit link');

  for (const [i, level] of levels.entries()) {
    const tile = page.locator(`[data-level="${level.id}"]`);
    assert.ok(await tile.isEnabled(), `${level.id} should be open`);
    if (levels[i + 2]) assert.ok(await page.locator(`[data-level="${levels[i + 2].id}"]`).isDisabled(), 'levels must unlock in order');
    if (i === 0) continue; // already beaten above
    await tile.click();
    await page.waitForSelector('.trap-layer', { state: 'attached' });
    await playLevel(page, tag, level.id);
    await page.locator('.to-home').click();
  }
  assert.deepEqual(errors, [], `${tag} console errors`);
  console.log(`${tag}: all ${levels.length} level(s) OK`);
}

// HUB_DIR: folder with the hub's ddgd-menu.js and ddgd-version.js, to test with the real pause menu.
const hub = process.env.HUB_DIR;
const server = await serve(undefined, hub ? { '/ddgd-menu.js': `${hub}/ddgd-menu.js`, '/ddgd-version.js': `${hub}/ddgd-version.js` } : {});
const browser = await chromium.launch();
try {
  await Promise.all(Object.keys(DEVICES).map(tag => run(browser, server.url, tag)));
} finally {
  await browser.close();
  server.close();
}
