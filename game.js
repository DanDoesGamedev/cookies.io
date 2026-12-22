// Cookies: engine. Pages and traps are data (data/*.json); trap behaviour lives in traps.js.
import { h } from './dom.js';
import { TRAP_TYPES, TRICKS } from './traps.js';

const load = f => fetch(`data/${f}.json`).then(r => r.json());
const [tunables, pages, trapRows, lists] = await Promise.all(['tunables', 'pages', 'traps', 'lists'].map(load));
const traps = Object.fromEntries(trapRows.map(t => [t.id, t]));

// Data checks: fail loudly in the console, never silently.
for (const t of trapRows) {
  if (!TRAP_TYPES[t.type]) console.error(`traps.json: "${t.id}" has unknown type "${t.type}"`);
  else if (!TRICKS[t.type].includes(t.trick)) console.error(`traps.json: "${t.id}" trick "${t.trick}" isn't handled by type "${t.type}"`);
}
for (const p of pages) for (const id of p.traps) if (!traps[id]) console.error(`pages.json: "${p.id}" uses missing trap "${id}"`);

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const touch = matchMedia('(pointer: coarse)').matches;

const state = { reached: 0, cleared: new Set(), start: 0, end: 0, cleanup: null };

// ---------- toast ----------
let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), tunables.toast_ms);
}

// ---------- timer ----------
const fmt = ms => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const elapsed = () => (state.start ? (state.end || performance.now()) - state.start : 0);
function startTimer() { if (!state.start) state.start = performance.now(); }
addEventListener('pointerdown', startTimer, { capture: true });
addEventListener('keydown', startTimer, { capture: true });
setInterval(() => {
  const clock = document.querySelector('.clock');
  if (clock) clock.textContent = `Time on site: ${fmt(elapsed())}`;
}, tunables.timer_tick_ms);

// ---------- routing ----------
const EXIT = pages.length;
const indexOf = hash => {
  if (hash === '#exit') return EXIT;
  const i = pages.findIndex(p => `#${p.id}` === hash);
  return i < 0 ? 0 : i;
};
const hashOf = i => (i >= EXIT ? '#exit' : `#${pages[i].id}`);

function route() {
  let i = indexOf(location.hash);
  if (i > state.reached) {
    toast('Nice try. We remember where you were 🍪');
    i = state.reached;
  }
  if (location.hash !== hashOf(i)) history.replaceState(null, '', hashOf(i));
  state.cleanup?.();
  state.cleanup = null;
  scrollTo(0, 0);
  if (i === EXIT) renderExit();
  else renderPage(i);
}
addEventListener('hashchange', route);

// ---------- page ----------
function renderPage(i) {
  const page = pages[i];
  const next = h('a', { class: 'continue', href: hashOf(i + 1), hidden: true, text: i + 1 === EXIT ? 'Leave this website →' : 'Continue reading →' });
  app.replaceChildren(
    h('header', { class: 'site-head' },
      h('div', { class: 'brand', text: page.fake_brand }),
      h('nav', { class: 'nav', 'aria-hidden': 'true' }, ['News', 'Opinion', 'Deals', 'Cookies'].map(t => h('span', { text: t }))),
      h('div', { class: 'clock', text: `Time on site: ${fmt(elapsed())}` })),
    h('main', { class: 'article' },
      h('h1', { text: page.title }),
      h('div', { class: 'byline', text: page.byline }),
      page.body.map((para, k) => [h('p', { text: para }), k === 0 && h('div', { class: 'ad-slot', 'aria-hidden': 'true', text: 'ADVERTISEMENT' })]),
      next),
  );

  const reveal = () => {
    document.body.classList.remove('blocked');
    next.hidden = false;
    next.focus();
  };
  if (state.cleared.has(page.id)) { reveal(); return; }

  document.body.classList.add('blocked');
  const layer = h('div', { class: 'trap-layer' }, h('div', { class: 'backdrop' }));
  app.append(layer);
  let k = 0;
  let unmount = null;
  const mountNext = () => {
    unmount?.();
    unmount = null;
    if (k >= page.traps.length) {
      layer.remove();
      state.cleared.add(page.id);
      state.reached = Math.max(state.reached, i + 1);
      reveal();
      return;
    }
    const trap = traps[page.traps[k++]];
    unmount = TRAP_TYPES[trap.type](layer, trap, { tunables, lists, toast, touch, done: () => setTimeout(mountNext) });
    const el = layer.querySelector('.trap');
    el.dataset.trap = trap.id;
    el.dataset.trick = trap.trick;
  };
  mountNext();
  state.cleanup = () => { unmount?.(); document.body.classList.remove('blocked'); };
}

// ---------- exit ----------
function renderExit() {
  state.end ||= performance.now();
  const time = fmt(elapsed());
  const line = `I escaped Cookies in ${time} 🍪 ${location.origin}${location.pathname}`;
  const copy = h('button', { class: 'btn btn-primary', text: 'Copy your time' });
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
  const again = h('button', { class: 'btn btn-quiet', text: 'Play again' });
  again.addEventListener('click', () => { location.hash = ''; location.reload(); });
  app.replaceChildren(h('main', { class: 'exit' },
    h('div', { class: 'big', text: 'Thanks for accepting all cookies!' }),
    h('p', { text: 'You rejected every single one. We kept them anyway.' }),
    h('div', { class: 'time', text: time }),
    h('p', { class: 'byline', text: 'Time spent escaping' }),
    h('div', { class: 'row' }, copy, again)));
}

route();

let pausedAt = 0;
window.DDGDMenu?.setup({
  playing: () => true,
  title: { text: 'Cookies', blurb: 'A news site really wants you to accept its cookies. Get out without giving in.' },
  onPause: () => { pausedAt = performance.now(); },
  onResume: () => { const now = performance.now(); if (state.start) state.start = Math.min(now, state.start + now - pausedAt); },
});
