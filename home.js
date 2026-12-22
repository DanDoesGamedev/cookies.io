// Level select, dressed up as a browser's new-tab page. Also the title screen, so it carries Quit.
import { h } from './dom.js';

// A tiny fake screenshot of the site, drawn from its theme.
function thumb(level) {
  const t = level.theme;
  return h('span', { class: 'thumb', 'aria-hidden': 'true', style: { background: t.paper, color: t.ink } },
    h('span', { class: 'thumb-head', style: { background: t.head, borderColor: t.accent, color: t.accent, font: t.brand_font }, text: level.name }),
    h('span', { class: 'thumb-icon', text: level.icon }),
    h('span', { class: 'thumb-banner' }, h('i', { style: { background: t.cta } }), h('i')));
}

export function renderHome(app, { levels, isOpen, beaten, play }) {
  const tiles = levels.map((level, i) => {
    const open = isOpen(i);
    const note = !open ? `Blocked until you escape ${levels[i - 1].name}` : beaten[level.id] ? 'Escaped' : 'Not escaped yet';
    return h('li', {}, h('button', { class: `tile-site${open ? '' : ' locked'}`, disabled: !open, 'data-level': level.id, onclick: () => play(level) },
      thumb(level),
      h('span', { class: 'tile-name', text: `${i + 1}. ${level.name}` }),
      h('span', { class: 'tile-note', text: open ? level.blurb : note }),
      open && h('span', { class: 'tile-state', text: note })));
  });
  app.replaceChildren(h('main', { class: 'newtab' },
    h('div', { class: 'tabstrip', 'aria-hidden': 'true' }, h('span', { class: 'tab', text: '🍪 New tab' })),
    h('div', { class: 'address', 'aria-hidden': 'true' }, h('span', { text: 'cookies://new-tab?trying-to-leave=true' })),
    h('div', { class: 'newtab-body' },
      h('h1', { text: 'Cookies' }),
      h('p', { class: 'lede', text: 'Pick a website. Try to leave it.' }),
      h('h2', { text: 'Sites that miss you' }),
      h('ol', { class: 'tiles' }, tiles),
      h('div', { class: 'newtab-foot' }, h('a', { class: 'ddgd-quit', href: '/', text: 'Quit game' })))));
}
