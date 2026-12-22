// Plays Cookies end to end in headless Chromium: desktop (mouse + keyboard) and phone (390x844, touch).
//   node test/play.mjs [--shots DIR]        needs Playwright with Chromium
// The hub's pause menu is blocked by a stub-free 404 locally, so this tests the game on its own.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve, chromium, DEVICES } from './lib/browser.mjs';
import { solvers, centre, press } from './lib/solve.mjs';

const at = process.argv.indexOf('--shots');
const SHOTS = at > 0 ? process.argv[at + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function look(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(sw <= iw, `${name}: sideways scroll (${sw} > ${iw})`);
}

async function run(browser, base, tag) {
  const touch = tag === 'phone';
  const page = await (await browser.newContext(DEVICES[tag])).newPage();
  const errors = [];
  page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto(`${base}#exit`);
  await page.waitForSelector('.trap');
  assert.equal(await page.evaluate(() => location.hash), '#p1', 'skipping to #exit should bounce to #p1');

  for (let n = 1; !(await page.locator('.exit').count()); n++) {
    assert.ok(n < 40, 'run never ended');
    if (await page.locator('.trap').count()) {
      const id = await page.locator('.trap').first().getAttribute('data-trap');
      const trick = await page.locator('.trap').first().getAttribute('data-trick');
      await look(page, `${tag}-${String(n).padStart(2, '0')}-${id}`);
      await solvers[trick](page, touch);
      await page.waitForFunction(old => document.querySelector('.trap')?.dataset.trap !== old, id);
    } else {
      await page.locator('.continue:visible').click();
      await page.waitForSelector('.trap, .exit');
    }
  }
  await look(page, `${tag}-exit`);
  assert.match(await page.innerText('.exit .time'), /\d+:\d\d/);
  assert.deepEqual(errors, [], `${tag} console errors`);
  console.log(`${tag}: full run OK`);
}

const server = await serve();
const browser = await chromium.launch();
try {
  for (const tag of Object.keys(DEVICES)) await run(browser, server.url, tag);
} finally {
  await browser.close();
  server.close();
}
