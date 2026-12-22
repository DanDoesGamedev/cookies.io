import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';
import { makeLoader } from '../../core/loader.js';

const T = data('tunables');
const run = (mode, ms, each = () => {}) => {
  const b = makeLoader(mode, T);
  for (let t = 0; t < ms; t += 50) { each(b, t); b.tick(50); }
  return b;
};

test('all three modes ship, each with its own trick', () => {
  const rows = data('traps').filter(t => t.type === 'loader');
  assert.deepEqual(rows.map(t => t.params.mode).sort(), ['reverse', 'stall99', 'wiggle']);
  assert.equal(new Set(rows.map(t => t.trick)).size, 3);
});

test('left alone, only stall99 finishes', () => {
  assert.equal(run('reverse', 60000).progress, 0);
  assert.equal(run('wiggle', 60000).progress, 0);
  assert.ok(run('stall99', T.fake_load_ms + T.idle_ms + 200).done);
});

test('stall99 never finishes while the player fidgets', () => {
  const b = run('stall99', 60000, (bar, t) => t % 1000 === 0 && bar.disturb());
  assert.equal(b.progress, 0.99);
});

test('reverse fills by pressing stop, drains by pressing faster', () => {
  assert.ok(run('reverse', 5000, (b, t) => t % 500 === 0 && b.press('stop')).done);
  assert.equal(run('reverse', 5000, (b, t) => t % 500 === 0 && b.press('faster')).progress, 0);
});

test('a hint always shows within fake_load_ms x 3', () => {
  for (const mode of ['reverse', 'stall99', 'wiggle']) {
    const b = run(mode, T.fake_load_ms * 3 + 50, bar => bar.disturb());
    assert.ok(b.hint, mode);
  }
});
