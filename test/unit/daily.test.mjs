import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';
import { dailyPages, utcDate } from '../../core/daily.js';

const levels = data('levels');
const ids = date => dailyPages(levels, date).map(p => p.id);

test('same day, same run; one page per level, in order', () => {
  assert.deepEqual(ids('2026-12-22'), ids('2026-12-22'));
  dailyPages(levels, '2026-12-22').forEach((p, i) => assert.ok(levels[i].pages.includes(p.id)));
});

test('the run changes from day to day', () => {
  const runs = new Set(Array.from({ length: 30 }, (_, d) => ids(utcDate(new Date(Date.UTC(2027, 0, d + 1)))).join()));
  assert.ok(runs.size >= 20, `only ${runs.size} different runs in 30 days`);
});

test('the day flips at midnight UTC, wherever the player is', () => {
  assert.equal(utcDate(new Date('2026-12-22T23:59:59Z')), '2026-12-22');
  assert.equal(utcDate(new Date('2026-12-23T01:00:00+02:00')), '2026-12-22');
});
