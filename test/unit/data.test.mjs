// Content checks: every row points at something that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../lib/load.mjs';

const traps = data('traps'), pages = data('pages'), lists = data('lists'), levels = data('levels');

test('ids are unique', () => {
  for (const [name, rows] of Object.entries({ traps, pages, levels })) {
    const ids = rows.map(r => r.id);
    assert.equal(new Set(ids).size, ids.length, `duplicate id in ${name}.json`);
  }
});

test('every page has 1-2 traps that exist', () => {
  const known = new Set(traps.map(t => t.id));
  for (const p of pages) {
    assert.ok(p.traps.length >= 1 && p.traps.length <= 2, `${p.id} has ${p.traps.length} traps`);
    for (const id of p.traps) assert.ok(known.has(id), `${p.id} uses missing trap ${id}`);
  }
});

test('banner lists exist', () => {
  for (const t of traps) if (t.params?.list) assert.ok(lists[t.params.list]?.length, `${t.id}: missing list ${t.params.list}`);
});

test('levels use existing pages, each page belongs to one level', () => {
  const known = new Set(pages.map(p => p.id));
  const used = levels.flatMap(l => l.pages);
  for (const id of used) assert.ok(known.has(id), `levels.json uses missing page ${id}`);
  assert.deepEqual([...used].sort(), [...known].sort(), 'orphan or shared page');
});

test('every level theme defines the same keys', () => {
  const keys = Object.keys(levels[0].theme).sort();
  for (const l of levels) assert.deepEqual(Object.keys(l.theme).sort(), keys, l.id);
});

test('every trick has three hints', () => {
  const hints = data('hints');
  for (const t of traps) {
    assert.equal(hints[t.trick]?.hints.length, 3, t.trick);
    if (hints[t.trick].touch) assert.equal(hints[t.trick].touch.length, 3, `${t.trick} (touch)`);
  }
});

test('every page has a photo, and every sound the code plays exists', async () => {
  for (const p of pages) assert.ok(p.photo?.icons && p.photo.caption && p.photo.colour, p.id);
  const { readFileSync, readdirSync } = await import('node:fs');
  const root = new URL('../../', import.meta.url);
  const files = [...readdirSync(root).filter(f => f.endsWith('.js')), ...readdirSync(new URL('traps/', root)).map(f => `traps/${f}`)];
  const sounds = data('sounds');
  for (const f of files) for (const call of readFileSync(new URL(f, root), 'utf8').matchAll(/sfx\(([^()]*)\)/g)) {
    for (const [, id] of call[1].matchAll(/'(\w+)'/g)) assert.ok(sounds[id], `${f}: no sound "${id}"`);
  }
});
