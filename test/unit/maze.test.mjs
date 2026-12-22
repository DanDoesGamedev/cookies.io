import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';
import { makeMaze, shortestEscape } from '../../core/maze.js';

const mazes = data('traps').filter(t => t.type === 'form');

test('every maze is escapable in 5 clicks or fewer, only by a grey link', () => {
  for (const t of mazes) {
    const { steps } = t.params;
    assert.ok(shortestEscape(steps) <= 5, `${t.id}: ${shortestEscape(steps)} clicks`);
    for (const b of steps.flatMap(s => s.buttons)) assert.equal(b.go === 'exit', b.go === 'exit' && b.style === 'link', `${t.id}: "${b.label}"`);
  }
});

test('every button goes somewhere real', () => {
  for (const t of mazes) for (const [i, s] of t.params.steps.entries()) for (const b of s.buttons) {
    if (['exit', 'restart'].includes(b.go)) continue;
    const m = makeMaze(t.params.steps);
    while (m.index < i) m.press('next');
    m.press(b.go);
    assert.ok(m.step, `${t.id}/${s.id}: "${b.label}" leads nowhere`);
  }
});
