// Balance simulation. Simulated players run the game's real rule modules (core/*.js) and real data (data/*.json).
//   npm run sim            print the tables
// What is real: runaway button geometry, switch relapses, popup spawning, maze paths, chat phrases, loader physics, reading length of all copy.
// What is a model: how fast people read, act and notice a trick (data/balance.json "players"). Tune those from playtests.
import { fileURLToPath } from 'node:url';
import { data } from '../lib/load.mjs';
import { makeRng } from '../../rng.js';
import { inCorner, jumpAway, stepFlee } from '../../core/flee.js';
import { makePopups } from '../../core/popups.js';
import { makeMaze } from '../../core/maze.js';
import { makeLoader } from '../../core/loader.js';
import { dailyPages } from '../../core/daily.js';

const T = data('tunables'), levels = data('levels'), hints = data('hints'), lists = data('lists');
export const balance = data('balance');
const pages = Object.fromEntries(data('pages').map(p => [p.id, p]));
export const traps = Object.fromEntries(data('traps').map(t => [t.id, t]));

const GIVE_UP_MS = 600000;
const words = s => s.split(/\s+/).length;
const readMs = (p, ...texts) => (p.wpm ? texts.flat().filter(Boolean).reduce((n, s) => n + words(s), 0) / p.wpm * 60000 : 0);

// ---------- doing the trick, once you know it ----------
const execute = {
  reject_runs: ({ p, rng }) => { let ms = p.act_ms * 2; while (rng.next() < p.misread) ms += p.act_ms; return ms; }, // Tab, Tab, Enter; or two fingers
  master_toggle: ({ p, trap }) => p.act_ms * 2 + trap.params.toggles * 34 / 1800 * 1000, // scroll the list, switch, save
  audio_link: ({ p }) => p.act_ms * 2 + (p.wpm ? 2500 : 0), // some people really say it

  // Chase the X with a pointer that has a top speed and shaky aim, until it's cornered.
  corner_the_x({ p, trap, rng, phone }) {
    const w = Math.min(trap.params.width, phone ? 366 : 9999), hgt = trap.params.height;
    const b = { left: 0, top: 0, right: w - 8, bottom: hgt - 8 };
    const me = { x: b.right - 28, y: 28, w: 44, h: 44 };
    const cursor = { x: w / 2, y: hgt / 2 };
    const mid = { x: b.right / 2, y: b.bottom / 2 };
    const tick = phone ? p.tap_ms : 16;
    let escaped = false;
    for (let ms = 0; ms < GIVE_UP_MS; ms += tick) {
      // Aim just inside the X, on the side nearer the middle of the box.
      const away = Math.atan2(mid.y - me.y, mid.x - me.x);
      const aim = { x: me.x + Math.cos(away) * 55 + (rng.next() - 0.5) * p.aim_px * 2, y: me.y + Math.sin(away) * 55 + (rng.next() - 0.5) * p.aim_px * 2 };
      const d = Math.hypot(aim.x - cursor.x, aim.y - cursor.y);
      const go = phone ? 1 : Math.min(1, p.pointer_px_s * tick / 1000 / (d || 1));
      cursor.x += (aim.x - cursor.x) * go;
      cursor.y += (aim.y - cursor.y) * go;
      const t = stepFlee(me, cursor.x, cursor.y, b, { dist: T.flee_distance_px, step: T.flee_step_px });
      if (!t) continue;
      if (!t.stuck) { escaped = true; me.x = t.x; me.y = t.y; continue; }
      if (escaped) return ms + p.act_ms;
      escaped = true;
      Object.assign(me, (({ x, y }) => ({ x, y }))(jumpAway(me, cursor.x, cursor.y, b, T.flee_distance_px, rng)));
    }
    return GIVE_UP_MS;
  },

  real_unsubscribe({ p, trap, rng }) {
    const g = makePopups({ multiply: T.popup_multiply, cap: T.popup_cap, linkAfter: trap.params.link_after, rng });
    let ms = 0;
    for (;;) {
      if (g.real !== null) {
        const looks = p.knows ? 1 + rng.int(2) : 1 + rng.int(g.open.length); // popups checked before finding the honest link
        return ms + looks * (readMs(p, 'One of these links', 'Unsubscribe') + p.act_ms * 0.6) + p.act_ms;
      }
      g.close(rng.pick(g.open).id);
      ms += p.act_ms;
    }
  },

  grey_link({ p, trap, rng }) {
    const m = makeMaze(trap.params.steps);
    for (let ms = 0; ms < GIVE_UP_MS;) {
      const s = m.step;
      ms += readMs(p, s.title, s.buttons.map(b => b.label)) + p.act_ms + (s.reasons ? p.act_ms + readMs(p, s.reasons) : 0);
      const right = s.buttons.find(b => b.go === 'exit') || s.buttons.find(b => b.go === 'next');
      if (m.press((rng.next() < p.misread ? rng.pick(s.buttons) : right).go)) return ms;
    }
    return GIVE_UP_MS;
  },

  magic_phrase({ p, page, trap, rng }) {
    const phrase = rng.pick(page.vars.phrase);
    const at = page.faq.findIndex(f => f.a.includes('{phrase}'));
    const opened = p.knows ? 1 : at + 1 + rng.int(page.faq.length - at);
    return opened * p.act_ms + readMs(p, page.faq.slice(0, opened).map(f => `${f.q} ${f.a}`))
      + phrase.length * p.type_ms + p.act_ms + T.chat_reply_ms * (trap.copy.win.length + 2);
  },

  do_opposite: ({ p }) => runLoader('reverse', (bar, t, dt) => { if (t % (p.act_ms * 0.5) < dt) bar.press('stop'); }),
  look_away: ({ p, rng }) => runLoader('stall99', (bar, t, dt) => { if (rng.next() < p.misread * dt / 4000) bar.disturb(); }),
  wiggle: ({ p, phone }) => runLoader('wiggle', (bar, t, dt) => bar.move(p.wiggle_px_s * (phone ? 0.8 : 1) * dt / 1000)),
};

function runLoader(mode, act) {
  const bar = makeLoader(mode, T);
  let t = 0;
  for (; !bar.done && t < GIVE_UP_MS; t += 20) { act(bar, t, 20); bar.tick(20); }
  return t;
}

// ---------- finding the trick ----------
// Read the trap, then poke at it. Every poke is a chance to notice the clue. Out of patience: take hints.
function discover({ p, trap, rng, phone }) {
  const c = trap.copy;
  const v = c.variants?.[0];
  let ms = readMs(p, c.title || v?.title, c.body || v?.body, c.small_print, c.greeting);
  if (p.knows) return { ms, hints: 0 };
  const list = (phone && hints[trap.trick].touch) || hints[trap.trick].hints;
  let used = 0;
  let chance = p.insight;
  for (let waited = 0; ;) {
    const step = p.act_ms + p.think_ms;
    ms += step;
    waited += step;
    if (rng.next() < chance) return { ms, hints: used };
    if (waited > p.patience_ms / (used + 1) && used < list.length) {
      ms += p.act_ms + readMs(p, list[used++]);
      waited = 0;
      chance = used === list.length ? 0.95 : chance + 0.2;
    }
  }
}

function playTrap(ctx, known) {
  const seen = known.has(ctx.trap.trick);
  known.add(ctx.trap.trick);
  // A trick you've met before is recognised almost at once, except the chat phrase, which is new every time.
  const found = seen ? { ms: readMs(ctx.p, ctx.trap.copy.title, ctx.trap.copy.small_print) + ctx.p.act_ms, hints: 0 } : discover(ctx);
  return { ms: Math.min(GIVE_UP_MS, found.ms + execute[ctx.trap.trick](ctx)), hints: found.hints };
}

// One run through some pages. Returns ms per trap plus the total, including reading the page and clicking on.
function playPages(ids, { player, phone, seed, known }) {
  const p = balance.players[player];
  const rng = makeRng(seed);
  let total = 0, hinted = 0;
  const perTrap = [];
  for (const id of ids) {
    const page = pages[id];
    total += readMs(p, page.title, page.body.map(b => b)) * 0.5 + p.act_ms; // most people skim
    for (const trapId of page.traps) {
      const r = playTrap({ p, page, trap: traps[trapId], rng: rng.fork(`${id}/${trapId}`), phone }, known);
      perTrap.push({ id: trapId, ...r });
      total += r.ms;
      if (r.hints) hinted++;
    }
  }
  return { total, perTrap, hinted };
}

const quantile = (xs, q) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] / 1000;

// Every player type plays all levels in order, `runs` times, remembering tricks from level to level.
export function campaign({ player, phone, runs = 200 }) {
  const byLevel = Object.fromEntries(levels.map(l => [l.id, []]));
  const byTrap = {};
  let hinted = 0, met = 0;
  for (let n = 0; n < runs; n++) {
    const known = new Set();
    for (const l of levels) {
      const r = playPages(l.pages, { player, phone, seed: `${player}/${phone}/${n}/${l.id}`, known });
      byLevel[l.id].push(r.total);
      hinted += r.hinted;
      met += r.perTrap.length;
      for (const t of r.perTrap) (byTrap[t.id] ||= []).push(t.ms);
    }
  }
  const stats = o => Object.fromEntries(Object.entries(o).map(([k, xs]) => [k, { median: quantile(xs, 0.5), p90: quantile(xs, 0.9), max: Math.max(...xs) / 1000 }]));
  return { levels: stats(byLevel), traps: stats(byTrap), hintRate: hinted / met };
}

// Is one day's run much harder than another's? Median time per day for someone who knows the tricks.
export function dailySpread({ days = 60, runs = 25 } = {}) {
  const tricks = Object.keys(execute);
  return Array.from({ length: days }, (_, d) => {
    const ids = dailyPages(levels, new Date(Date.UTC(2027, 0, d + 1)).toISOString().slice(0, 10)).map(x => x.id);
    return quantile(Array.from({ length: runs }, (_, n) => playPages(ids, { player: 'regular', phone: false, seed: `${d}/${n}`, known: new Set(tricks) }).total), 0.5);
  });
}

// ---------- tables ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = n => n.toFixed(0).padStart(5);
  const cols = [['newcomer', false], ['newcomer', true], ['regular', false], ['speedrunner', false]];
  const res = cols.map(([player, phone]) => campaign({ player, phone }));
  const head = cols.map(([player, phone]) => `${player}${phone ? ' (phone)' : ''}`.padStart(20)).join('');
  for (const kind of ['levels', 'traps']) {
    console.log(`\n${kind} (seconds: median / p90)`.padEnd(24) + head);
    for (const id of Object.keys(res[0][kind])) console.log(id.padEnd(24) + res.map(r => `${f(r[kind][id].median)} /${f(r[kind][id].p90)}`.padStart(20)).join(''));
  }
  console.log('\ntraps needing a hint'.padEnd(25) + res.map(r => `${(r.hintRate * 100).toFixed(0)}%`.padStart(20)).join(''));
  const days = dailySpread();
  console.log(`\ndaily run, 60 days: ${Math.min(...days).toFixed(0)}-${Math.max(...days).toFixed(0)} s, median ${quantile(days.map(d => d * 1000), 0.5).toFixed(0)} s`);
}
