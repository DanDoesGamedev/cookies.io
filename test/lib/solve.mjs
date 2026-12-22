// How a player beats each trick, one solver per trick. Each also checks the obvious shortcut does NOT work.
import assert from 'node:assert/strict';

export async function centre(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}

export async function press(page, touch, x, y) {
  if (touch) return page.touchscreen.tap(x, y);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
}

async function masterToggle(page) {
  await page.locator('.row .btn-primary').click(); // Accept resets the banner instead of closing it
  assert.ok(await page.locator('.toggle.master').count());
  await page.locator('.toggle.master input').scrollIntoViewIfNeeded();
  await page.locator('.toggle.master input').click();
  await page.locator('.row .save').click();
}

async function rejectRuns(page, touch) {
  const before = await centre(page, '.reject');
  await press(page, touch, ...before);
  await page.waitForTimeout(300);
  assert.ok(await page.locator('.reject').count(), 'Reject was caught by a plain press');
  assert.notDeepEqual(await centre(page, '.reject'), before, 'Reject did not run');
  if (touch) {
    const [x, y] = await centre(page, '.reject');
    const cdp = await page.context().newCDPSession(page);
    const far = { x: 30, y: 400, id: 1 }, on = { x, y, id: 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [far] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [far, on] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await tabTo(page, '.reject');
    await page.keyboard.press('Enter');
  }
}

export async function tabTo(page, sel, max = 80) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate(s => document.activeElement?.matches(s), sel)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Tab never reached ${sel}`);
}

// Herd the fleeing X into the top-right corner, then press it.
async function cornerTheX(page, touch) {
  await press(page, touch, ...await centre(page, '.x'));
  await page.waitForTimeout(200);
  assert.ok(await page.locator('.popup').count(), 'X was caught without cornering it');
  for (let i = 0; i < 120 && !(await page.locator('.x.cornered').count()); i++) {
    const [x, y] = await centre(page, '.x');
    if (touch) await page.touchscreen.tap(x - 55, y + 55);
    else await page.mouse.move(x - 55, y + 55);
    await page.waitForTimeout(140);
  }
  assert.ok(await page.locator('.x.cornered').count(), 'X never cornered');
  await press(page, touch, ...await centre(page, '.x'));
}

async function audioLink(page) {
  await page.locator('.captcha .btn-primary').click();
  await page.waitForFunction(() => document.querySelector('.err')?.textContent);
  await page.locator('.audio-link').click();
  await page.locator('.audio .btn-primary').click();
}

// Close popups until the honest link shows up, then use it.
async function realUnsubscribe(page) {
  const count = () => page.locator('.newsletter').count();
  assert.equal(await count(), 1);
  const link = page.locator('.newsletter .text-link', { hasText: /^Unsubscribe$/ });
  for (let i = 0; i < 10 && !(await link.count()); i++) {
    const before = await count();
    await page.locator('.newsletter .x').last().click();
    assert.ok(await count() >= before, 'closing a popup must not thin them out');
  }
  await page.midTrap?.('spread');
  await link.evaluate(el => el.focus()); // raises its popup above the pile, as Tab would
  await link.click();
}

// Follow the loud button once to prove it loops, then take the honest route to the grey link.
async function greyLink(page) {
  const start = await page.locator('.form h2').innerText();
  await page.locator('.form .btn-primary').click();
  assert.equal(await page.locator('.form h2').innerText(), start, 'the loud button should lead back to step 1');
  for (let i = 0; i < 5; i++) {
    const exit = page.locator('.form [data-go="exit"]');
    if (await exit.count()) { await page.midTrap?.('exit'); await exit.click(); return; }
    if (await page.locator('.form input[type=radio]').count()) await page.locator('.form input[type=radio]').first().click();
    await page.locator('.form .btn-quiet').click();
  }
  assert.fail('maze not escaped in 5 steps');
}

// Ask to leave (gets dodged), find the phrase in the FAQ, say it in capitals.
async function magicPhrase(page) {
  const say = async text => { await page.locator('.chat-box input').fill(text); await page.keyboard.press('Enter'); };
  const bots = page.locator('.msg.bot');
  const before = await bots.count();
  await say('I want to leave');
  await bots.nth(before).waitFor();
  let phrase = null;
  for (const d of await page.locator('.faq details').all()) {
    await d.locator('summary').click();
    phrase ||= (await d.locator('p').innerText()).match(/typ\w* “(.+?)”/)?.[1];
  }
  assert.ok(phrase, 'the phrase must be findable in the FAQ');
  await page.midTrap?.('faq');
  await say(`${phrase.toUpperCase()}!!`);
}

const percent = async page => parseInt(await page.locator('.pct').innerText(), 10);

async function doOpposite(page) {
  await page.locator('[data-does="faster"]').click();
  assert.ok(await percent(page) < 50, '"faster" must lose progress');
  for (let i = 0; i < 12 && await page.locator('.loader').count(); i++) await page.locator('[data-does="stop"]').click({ timeout: 1000 }).catch(() => {});
}

async function wiggle(page, touch) {
  await page.waitForTimeout(400);
  assert.equal(await percent(page), 0, 'must not load by itself');
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 700, id: 1 }] });
    await send('touchStart', 60);
    for (let i = 0; i < 200 && await page.locator('.loader').count(); i++) await send('touchMove', i % 2 ? 60 : 130);
    await send('touchEnd');
  } else {
    for (let i = 0; i < 200 && await page.locator('.loader').count(); i++) await page.mouse.move(i % 2 ? 200 : 270, 300);
  }
}

async function lookAway(page) {
  await page.waitForFunction(() => document.querySelector('.pct')?.textContent === '99%');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Shift'); // fidgeting resets it
  await page.waitForTimeout(2500);
  assert.equal(await percent(page), 99, 'fidgeting must keep it stuck');
  await page.midTrap?.('stuck');
}

export const solvers = { master_toggle: masterToggle, reject_runs: rejectRuns, corner_the_x: cornerTheX, audio_link: audioLink,
  real_unsubscribe: realUnsubscribe, grey_link: greyLink, magic_phrase: magicPhrase,
  do_opposite: doOpposite, wiggle, look_away: lookAway };

// The same tricks with no pointer at all: Tab, Enter, Space, arrows and typing.
const enter = async (page, sel) => { await tabTo(page, sel); await page.keyboard.press('Enter'); };

export const keyboardSolvers = {
  async master_toggle(page) {
    await tabTo(page, '.toggle.master input');
    await page.keyboard.press('Space');
    await enter(page, '.row .save');
  },
  reject_runs: page => enter(page, '.reject'),
  async corner_the_x(page) {
    await enter(page, '.x');
    assert.ok(await page.locator('.popup').count(), 'Enter alone must not close it');
    for (const key of ['ArrowLeft', 'ArrowUp']) for (let i = 0; i < 9; i++) await page.keyboard.press(key);
    assert.ok(await page.locator('.x.cornered').count(), 'arrow keys never cornered it');
    await page.keyboard.press('Enter');
  },
  async audio_link(page) { await enter(page, '.audio-link'); await page.keyboard.press('Enter'); },
  async real_unsubscribe(page) {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const on = await page.evaluate(() => ({ text: document.activeElement.textContent, x: document.activeElement.matches('.newsletter .x') }));
      const honest = await page.locator('.newsletter .text-link', { hasText: /^Unsubscribe$/ }).count();
      if (on.text === 'Unsubscribe' || (!honest && on.x)) await page.keyboard.press('Enter');
      if (on.text === 'Unsubscribe') return;
    }
    assert.fail('never reached the honest link');
  },
  async grey_link(page) {
    for (let i = 0; i < 5; i++) {
      if (await page.locator('.form [data-go="exit"]').count()) return enter(page, '.form [data-go="exit"]');
      if (await page.locator('.form input').count()) { await tabTo(page, '.form input'); await page.keyboard.press('Space'); }
      await enter(page, '.form .btn-quiet');
    }
  },
  async magic_phrase(page) {
    let phrase = null;
    for (let i = 0; i < 40 && !phrase; i++) {
      await page.keyboard.press('Tab');
      if (!await page.evaluate(() => document.activeElement.matches('summary'))) continue;
      await page.keyboard.press('Enter');
      phrase = (await page.evaluate(() => document.activeElement.parentElement.querySelector('p').innerText)).match(/typ\w* “(.+?)”/)?.[1];
    }
    await tabTo(page, '.chat-box input');
    await page.keyboard.type(phrase);
    await page.keyboard.press('Enter');
  },
  async do_opposite(page) {
    await tabTo(page, '[data-does="stop"]');
    for (let i = 0; i < 12 && await page.locator('.loader').count(); i++) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(60); // let the bar finish, or a spare Enter lands on the Continue link
    }
  },
  async wiggle(page) { for (let i = 0; i < 80 && await page.locator('.loader').count(); i++) await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight'); },
  look_away: () => {},
};
