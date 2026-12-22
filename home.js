// Level select, dressed up as a browser's new-tab page. Also the title screen, so it carries Quit.
import { h } from './dom.js';

// A tiny fake screenshot of the site, drawn from its theme.
function thumb(level) {
  const t = level.theme;
  return h('span', { class: 'thumb', 'aria-hidden': 'true', style: { background: t.paper, color: t.ink } },
    h('span', { class: 'thumb-head', style: { background: t.head, borderColor: t.link, color: t.accent, font: t.brand_font }, text: level.name }),
    h('span', { class: 'thumb-icon', text: level.icon }),
    h('span', { class: 'thumb-banner' }, h('i', { style: { background: t.cta } }), h('i')));
}

export function renderHome(app, { levels, isOpen, progress, fmt, play, daily, today, playDaily, howTo, settings }) {
  const tiles = levels.map((level, i) => {
    const open = isOpen(i);
    const note = !open ? `Blocked until you escape ${levels[i - 1].name}` : progress.beaten[level.id] ? `Escaped${progress.best[level.id] ? ` in ${fmt(progress.best[level.id])}` : ''}` : 'Not escaped yet';
    return h('li', {}, h('button', { class: `tile-site${open ? '' : ' locked'}`, disabled: !open, 'data-level': level.id, onclick: () => play(level) },
      thumb(level),
      h('span', { class: 'tile-name', text: `${i + 1}. ${level.name}` }),
      h('span', { class: 'tile-note', text: open ? level.blurb : note }),
      open && h('span', { class: 'tile-state', text: note })));
  });
  const day = new Date(`${today}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  app.replaceChildren(h('main', { class: 'newtab' },
    h('div', { class: 'tabstrip', 'aria-hidden': 'true' }, h('span', { class: 'tab', text: '🍪 New tab' })),
    h('div', { class: 'address', 'aria-hidden': 'true' }, h('span', { text: 'cookies://new-tab?trying-to-leave=true' })),
    h('div', { class: 'newtab-body' },
      h('h1', { text: 'Cookies' }),
      h('p', { class: 'lede', text: 'Pick a website. Try to leave it.' }),
      h('button', { class: 'daily', onclick: playDaily },
        h('span', { class: 'daily-icon', 'aria-hidden': 'true', text: daily.icon }),
        h('span', { class: 'daily-text' },
          h('span', { class: 'tile-name', text: `${daily.name}: ${day}` }),
          h('span', { class: 'tile-note', text: daily.blurb }),
          h('span', { class: 'tile-state', text: progress.daily.date === today ? `Escaped in ${fmt(progress.daily.ms)}` : 'Not escaped yet' }))),
      h('h2', { text: 'Sites that miss you' }),
      h('ol', { class: 'tiles' }, tiles),
      h('div', { class: 'newtab-foot' },
        h('button', { class: 'foot-btn how', text: 'How to play', onclick: howTo }),
        h('button', { class: 'foot-btn open-settings', text: 'Settings', onclick: settings }),
        h('a', { class: 'ddgd-quit', href: '/', text: 'Quit game' })))));
}
