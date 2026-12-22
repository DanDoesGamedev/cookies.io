import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../rng.js';

const roll = r => Array.from({ length: 20 }, () => r.next());

test('same seed, same rolls; different seed, different rolls', () => {
  assert.deepEqual(roll(makeRng('2026-12-22')), roll(makeRng('2026-12-22')));
  assert.notDeepEqual(roll(makeRng('2026-12-22')), roll(makeRng('2026-12-23')));
});

test('forks do not depend on how much the parent was used', () => {
  const a = makeRng('x'), b = makeRng('x');
  a.next();
  assert.deepEqual(roll(a.fork('p1')), roll(b.fork('p1')));
});

test('int stays in range and shuffle keeps every item', () => {
  const r = makeRng('y');
  for (let i = 0; i < 500; i++) assert.ok([0, 1, 2].includes(r.int(3)));
  assert.deepEqual(r.shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
});
