import test from 'node:test';
import assert from 'node:assert/strict';
import { makePopups } from '../../core/popups.js';
import { makeRng } from '../../rng.js';

const make = (seed, linkAfter = 1) => makePopups({ multiply: 2, cap: 9, linkAfter, rng: makeRng(seed) });

test('closing popups never clears them and never passes the cap', () => {
  const rng = makeRng('closer');
  const g = make('a');
  for (let i = 0; i < 500; i++) {
    g.close(rng.pick(g.open).id);
    assert.ok(g.open.length >= 2 && g.open.length <= 9);
  }
});

test('the real link appears after linkAfter closes and is always on an open popup', () => {
  for (const linkAfter of [1, 3]) {
    const g = make(`b${linkAfter}`, linkAfter);
    for (let i = 1; i <= 60; i++) {
      g.close(g.real ?? g.open[0].id); // worst case: keep closing the honest one
      assert.equal(g.real !== null, i >= linkAfter);
      if (g.real !== null) assert.ok(g.open.some(p => p.id === g.real));
    }
    assert.equal(g.unsubscribe(g.open.find(p => p.id !== g.real).id), false);
    assert.equal(g.unsubscribe(g.real), true);
    assert.equal(g.open.length, 0);
  }
});
