// Cookies: engine. Levels, pages and traps are data (data/*.json); trap behaviour lives in traps.js.
import { h, template } from './dom.js';
import { TRAP_TYPES, TRICKS } from './traps.js';
import { makeRng } from './rng.js';
import { load, save } from './store.js';
import { renderHome } from './home.js';
import { intro, hintButton, howTo } from './help.js';
import { initAudio, sfx } from './audio.js';
import { applySettings, calm, openSettings, settingsItems } from './settings.js';
import { dailyPages, dailySeed, utcDate } from './core/daily.js';

const fetchData = f => fetch(`data/${f}.json`).then(r => r.json());
const [tunables, levels, daily, pageRows, trapRows, lists, help, hints, sounds] = await Promise.all(['tunables', 'levels', 'daily', 'pages', 'traps', 'lists', 'help', 'hints', 'sounds'].map(fetchData));
const traps = Object.fromEntries(trapRows.map(t => [t.id, t]));
const pages = Object.fromEntries(pageRows.map(p => [p.id, p]));

// Data checks: fail loudly in the console, never silently.
for (const t of trapRows) {
  if (!TRAP_TYPES[t.type]) console.error(`traps.json: "${t.id}" has unknown type "${t.type}"`);
  else if (!TRICKS[t.type].includes(t.trick)) console.error(`traps.json: "${t.id}" trick "${t.trick}" isn't handled by type "${t.type}"`);
  if (!hints[t.trick]) console.error(`hints.json: no hints for trick "${t.trick}"`);
}
for (const p of pageRows) for (const id of p.traps) if (!traps[id]) console.error(`pages.json: "${p.id}" uses missing trap "${id}"`);
for (const l of levels) for (const id of l.pages) if (!pages[id]) console.error(`levels.json: "${l.id}" uses missing page "${id}"`);

initAudio(sounds);
applySettings();
// Every button clicks, unless it makes its own noise first.
addEventListener('click', e => { if (e.target.closest?.('button, a')) sfx('click'); }, { capture: true });

const app = document.getElementById('app');
const gameUrl = document.querySelector('meta[property="og:url"]').content; // the same link wherever it's played, itch included
const toastEl = document.getElementById('toast');
const touch = matchMedia('(pointer: coarse)').matches;

const progress = load('progress', { beaten: {}, best: {}, daily: {}, introSeen: false });
// The level select only exists once level 1 is beaten. Until then the site opens straight into level 1.
const homeUnlocked = () => !!progress.beaten[levels[0].id];
const isOpen = i => i === 0 || !!progress.beaten[levels[i - 1].id];

let run = null;      // { level, pages: [{ level, page }], seed, date (daily only), reached, cleared, hinted, start, end }; null on the level select
let cleanup = null;  // tears down whatever trap is on screen

// ---------- toast ----------
let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), tunables.toast_ms);
}

const hushToast = () => toastEl.classList.remove('show');

// ---------- timer ----------
const fmt = ms => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const elapsed = () => (run?.start ? (run.end || performance.now()) - run.start : 0);
let introOpen = false; // reading the intro is free
function startTimer() { if (run && !run.start && !introOpen) run.start = performance.now(); }
addEventListener('pointerdown', startTimer, { capture: true });
addEventListener('keydown', startTimer, { capture: true });
setInterval(() => {
  const clock = document.querySelector('.clock');
  if (clock) clock.textContent = `Time on site: ${fmt(elapsed())}`;
}, tunables.timer_tick_ms);

// ---------- routing ----------
const indexOf = hash => {
  if (hash === '#exit') return run.pages.length;
  return Math.max(0, run.pages.findIndex(p => `#${p.page.id}` === hash));
};
const hashOf = i => (i >= run.pages.length ? '#exit' : `#${run.pages[i].page.id}`);

function teardown() {
  cleanup?.();
  cleanup = null;
  scrollTo(0, 0);
}

function applyTheme(theme) {
  for (const [k, v] of Object.entries(theme)) document.body.style.setProperty(`--${k.replace(/_/g, '-')}`, v);
}

function start(fields) {
  run = { reached: 0, cleared: new Set(), hinted: new Set(), start: 0, end: 0, ...fields };
  if (location.hash === hashOf(0)) route();
  else location.hash = hashOf(0);
}
const startLevel = level => start({ level, seed: level.id, pages: level.pages.map(id => ({ level, page: pages[id] })) });
function startDaily() {
  const date = utcDate();
  start({ level: daily, date, seed: dailySeed(date), pages: dailyPages(levels, date).map(({ level, id }) => ({ level, page: pages[id] })) });
}
const replay = () => (run.date ? startDaily() : startLevel(run.level));

function resetProgress() {
  Object.assign(progress, { beaten: {}, best: {}, daily: {}, introSeen: false });
  save('progress', progress);
  goHome();
}

function goHome() {
  if (!homeUnlocked()) { startLevel(levels[0]); return; }
  run = null;
  hushToast();
  teardown();
  if (location.hash) history.pushState(null, '', location.pathname + location.search);
  renderHome(app, { levels, isOpen, progress, fmt, play: startLevel, daily, today: utcDate(), playDaily: startDaily, howTo: () => howTo(help.howto), settings: () => openSettings({ onReset: resetProgress }) });
}

function route() {
  if (!run || (!location.hash && homeUnlocked())) { goHome(); return; }
  let i = indexOf(location.hash);
  if (i > run.reached) {
    toast('Nice try. We remember where you were 🍪');
    i = run.reached;
  }
  if (location.hash !== hashOf(i)) history.replaceState(null, '', hashOf(i));
  teardown();
  if (i === run.pages.length) renderExit();
  else renderPage(i);
}
addEventListener('hashchange', route);
addEventListener('popstate', () => { if (!location.hash) route(); });

// ---------- page ----------
function renderPage(i) {
  const { page, level } = run.pages[i];
  applyTheme(level.theme);
  const last = i + 1 === run.pages.length;
  const rng = makeRng(run.seed).fork(page.id);
  // Page vars: one value picked per run, usable as {name} in the page's text and by its traps.
  const varRng = rng.fork('vars');
  const vars = Object.fromEntries(Object.entries(page.vars || {}).map(([k, options]) => [k, varRng.pick(options)]));
  const next = h('a', { class: 'continue', href: hashOf(i + 1), hidden: true, text: last ? 'Leave this website →' : 'Continue →' });
  app.replaceChildren(
    h('header', { class: 'site-head' },
      h('div', { class: 'brand', text: page.fake_brand || level.name }),
      h('nav', { class: 'nav', 'aria-hidden': 'true' }, level.nav.map(t => h('span', { text: t }))),
      h('div', { class: 'page-no', text: `Page ${i + 1} of ${run.pages.length}` }),
      h('div', { class: 'clock', text: `Time on site: ${fmt(elapsed())}` })),
    h('main', { class: 'article' },
      h('h1', { text: page.title }),
      h('div', { class: 'byline', text: page.byline }),
      h('figure', { class: 'photo' },
        h('div', { class: 'photo-art', 'aria-hidden': 'true', style: { background: page.photo.colour } }, [...new Intl.Segmenter().segment(page.photo.icons)].map(s => h('span', { text: s.segment }))),
        h('figcaption', { text: page.photo.caption })),
      page.body.map((para, k) => [h('p', { text: para }), k === 0 && h('div', { class: 'ad-slot', 'aria-hidden': 'true' }, h('small', { text: 'ADVERTISEMENT' }), h('b', { text: rng.fork('ad').pick(lists.ads) }))]),
      page.faq && h('section', { class: 'faq' }, page.faq.map(f => h('details', {}, h('summary', { text: f.q }), h('p', { text: template(f.a, vars) })))),
      next),
  );

  const article = app.querySelector('.article');
  const reveal = () => {
    article.inert = false;
    document.body.classList.remove('blocked', 'docked');
    next.hidden = false;
    next.focus();
  };
  if (run.cleared.has(page.id)) { reveal(); return; }

  document.body.classList.add('blocked');
  const layer = h('div', { class: 'trap-layer' }, h('div', { class: 'backdrop' }));
  app.append(layer);
  let k = 0;
  let unmount = null;
  let dropHints = null;
  const mountNext = () => {
    unmount?.();
    unmount = null;
    dropHints?.();
    dropHints = null;
    if (k >= page.traps.length) {
      layer.remove();
      run.cleared.add(page.id);
      sfx('clear');
      run.reached = Math.max(run.reached, i + 1);
      reveal();
      return;
    }
    const trap = traps[page.traps[k++]];
    // Docked traps leave the page readable: the answer is on it.
    document.body.classList.toggle('docked', !!TRAP_TYPES[trap.type].docked);
    let finished = false;
    const done = () => { if (!finished) { finished = true; setTimeout(() => { if (unmount === mine) mountNext(); }); } };
    const mine = TRAP_TYPES[trap.type](layer, trap, { tunables, lists, toast, touch, rng: rng.fork(k), vars, done });
    unmount = mine;
    layer.dataset.trap = trap.id;
    layer.dataset.trick = trap.trick;
    dropHints = hintButton(layer, {
      copy: help,
      hints: (touch && hints[trap.trick].touch) || hints[trap.trick].hints,
      nudgeMs: tunables.hint_nudge_ms,
      onUse: () => run.hinted.add(page.id),
    });
    // Behind a blur the page is out of reach for everyone, so Tab and screen readers skip it too.
    article.inert = !TRAP_TYPES[trap.type].docked;
    // Move focus into the trap so its title is read out and Tab starts there.
    const box = layer.querySelector('.trap');
    if (!box.contains(document.activeElement)) { box.tabIndex = -1; box.focus({ preventScroll: true }); }
  };
  if (progress.introSeen) mountNext();
  else {
    introOpen = article.inert = true;
    unmount = intro(layer, help.intro, () => {
      introOpen = false;
      progress.introSeen = true;
      save('progress', progress);
      startTimer();
      mountNext();
    });
  }
  cleanup = () => { unmount?.(); unmount = null; dropHints?.(); document.body.classList.remove('blocked', 'docked'); };
}

// ---------- exit ----------
function renderExit() {
  hushToast();
  run.end ||= performance.now();
  const { level } = run;
  const ms = Math.round(elapsed());
  const firstWin = !run.date && !progress.beaten[level.id];
  // Best time: per level, or for today's daily run.
  const old = run.date ? (progress.daily.date === run.date ? progress.daily.ms : 0) : progress.best[level.id];
  const isBest = !old || ms < old;
  if (isBest && run.date) progress.daily = { date: run.date, ms };
  else if (isBest) progress.best[level.id] = ms;
  if (!run.date) progress.beaten[level.id] = true;
  save('progress', progress);

  const time = fmt(ms);
  const line = `Cookies ${run.date || level.name} · ${time} · ${run.pages.map(p => (run.hinted.has(p.page.id) ? '💡' : '🍪')).join('')} ${gameUrl}`;
  const copy = h('button', { class: 'btn btn-quiet copy', text: 'Copy your time' });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(line); }
    catch {
      const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } });
      ta.value = line;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    copy.textContent = 'Copied!';
  });
  sfx('win');
  const nextLevel = run.date ? null : levels[levels.indexOf(level) + 1];
  app.replaceChildren(h('main', { class: 'exit' },
    h('h1', { class: 'big', tabindex: '-1', text: level.exit.title }),
    h('p', { text: level.exit.body }),
    h('div', { class: 'time', text: time }),
    h('p', { class: 'byline', text: isBest ? (old ? `New best! It was ${fmt(old)}.` : 'Your first time. It can only get better.') : `Your best is ${fmt(old)}.` }),
    h('p', { class: 'share-line', text: line }),
    firstWin && nextLevel && h('p', { class: 'unlocked', text: `New site unlocked: ${nextLevel.icon} ${nextLevel.name}` }),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary to-home', text: 'Open a new tab', onclick: goHome }),
      nextLevel && h('button', { class: 'btn btn-quiet next-level', text: `Visit ${nextLevel.name}`, onclick: () => startLevel(nextLevel) }),
      copy,
      h('button', { class: 'btn btn-quiet again', text: 'Play again', onclick: replay }))));
  if (!calm()) {
    const icon = level.icon;
    app.append(h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: tunables.confetti }, (_, k) => h('span', {
      text: k % 3 ? '🍪' : icon,
      style: { left: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 0.9}s`, fontSize: `${16 + Math.random() * 20}px` },
    }))));
  }
  app.querySelector('h1').focus({ preventScroll: true });
}

route();

let pausedAt = 0;
window.DDGDMenu?.setup({
  playing: () => !!run && !run.end,
  toTitle: goHome,
  settings: settingsItems,
  onPause: () => { pausedAt = performance.now(); },
  onResume: () => { const now = performance.now(); if (run?.start) run.start = Math.min(now, run.start + now - pausedAt); },
});
