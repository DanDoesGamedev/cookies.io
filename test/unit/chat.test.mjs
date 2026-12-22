import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';
import { makeChat } from '../../core/chat.js';

const traps = data('traps').filter(t => t.type === 'chat');
const pages = data('pages');

for (const t of traps) {
  const page = pages.find(p => p.traps.includes(t.id));
  const make = phrase => makeChat({ ...t.params, phrase });

  test(`${t.id}: every phrase wins whatever the case or punctuation, and the FAQ shows it`, () => {
    assert.ok(page.faq.some(f => f.a.includes('{phrase}')), 'phrase is not on the page');
    for (const phrase of page.vars.phrase) {
      for (const said of [phrase, phrase.toUpperCase(), `ok, ${phrase}!!`]) assert.ok(make(phrase).send(said).win, said);
    }
  });

  test(`${t.id}: no quick reply wins, and asking to leave never does`, () => {
    const chips = [...t.copy.chips, ...t.params.replies.flatMap(r => r.chips || [])];
    for (const phrase of page.vars.phrase) for (const said of [...chips, 'exit', 'LEAVE', 'let me out', 'asdf']) {
      const r = make(phrase).send(said);
      assert.ok(!r.win && r.say, said);
    }
  });
}
