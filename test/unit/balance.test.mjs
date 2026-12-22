// Balance limits, checked by simulated players (test/sim/sim.mjs). Targets are in data/balance.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';
import { makeRng } from '../../rng.js';
import { makeToggles } from '../../core/toggles.js';
import { balance, campaign, dailySpread } from '../sim/sim.mjs';

const { targets } = balance;
const levels = data('levels'), T = data('tunables');
const pagesIn = Object.fromEntries(levels.map(l => [l.id, l.pages.length]));
const players = ['newcomer', 'regular', 'speedrunner'];
const res = Object.fromEntries(players.flatMap(p => [false, true].map(phone => [`${p}${phone ? ' phone' : ''}`, campaign({ player: p, phone })])));
const within = (v, [lo, hi], what) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(0)}s, want ${lo}-${hi}s`);

test('everyone escapes every trap, and nobody is stuck on one for long', () => {
  for (const [who, r] of Object.entries(res)) for (const [id, t] of Object.entries(r.traps)) {
    assert.ok(t.max < 600, `${who} never beat ${id}`);
    assert.ok(t.p90 <= targets.trap_p90_s, `${who} on ${id}: p90 ${t.p90.toFixed(0)}s`);
  }
});

test('levels take the right amount of time', () => {
  for (const l of levels) {
    for (const who of ['newcomer', 'regular']) within(res[who].levels[l.id].median, targets.level_first_time_s, `${who} on ${l.id}`);
    within(res.speedrunner.levels[l.id].median, targets.level_speedrun_s, `speedrunner on ${l.id}`);
  }
});

test('difficulty curve: from level 2 on, time per page never drops much', () => {
  for (const who of ['newcomer', 'regular']) {
    const perPage = levels.map(l => res[who].levels[l.id].median / pagesIn[l.id]);
    for (let i = 2; i < perPage.length; i++) assert.ok(perPage[i] >= perPage[i - 1] * (1 - targets.curve_dip_max), `${who}: ${levels[i].id} is easier than ${levels[i - 1].id} (${perPage.map(v => v.toFixed(0))})`);
  }
});

test('phones are not at a disadvantage', () => {
  for (const who of players) for (const l of levels) {
    const ratio = res[`${who} phone`].levels[l.id].median / res[who].levels[l.id].median;
    assert.ok(ratio <= targets.phone_vs_desktop, `${who} on ${l.id}: phone is ${ratio.toFixed(1)}x slower`);
  }
});

test('most traps are beaten without hints', () => {
  assert.ok(res.newcomer.hintRate <= targets.hint_use_max, `newcomers need hints on ${(res.newcomer.hintRate * 100).toFixed(0)}%`);
  assert.ok(res.newcomer.hintRate > 0.05, 'too easy: newcomers almost never need a hint');
});

test('daily runs are about equally hard from day to day', () => {
  const days = dailySpread().sort((a, b) => a - b);
  const mid = days[days.length >> 1];
  for (const d of [days[0], days.at(-1)]) assert.ok(Math.abs(d / mid - 1) <= targets.daily_spread, `${d.toFixed(0)}s against a usual ${mid.toFixed(0)}s`);
});

test('switching off all 40 one by one also works, just slowly', () => {
  const wall = makeToggles(40, T.toggle_relapse_every, makeRng('stubborn'));
  let clicks = 0;
  while (!wall.allOff()) { wall.set(wall.on.indexOf(true), false); assert.ok(++clicks < 200, 'never ends'); }
  assert.ok(clicks > 40, 'relapses should cost extra clicks');
});
