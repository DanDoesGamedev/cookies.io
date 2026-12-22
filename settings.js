// Player settings: one list, shown in the pause menu (as buttons) and on the level select (as a dialog).
import { h } from './dom.js';
import { load, save } from './store.js';
import { setVolume, sfx } from './audio.js';

const CHOICES = {
  sound: [['full', 1], ['quiet', 0.4], ['off', 0]],
  text: [['normal', 1], ['large', 1.15], ['larger', 1.3]],
  motion: [['full', false], ['reduced', true]],
};
const LABELS = { sound: 'Sound', text: 'Text size', motion: 'Motion' };
const systemCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = load('settings', { sound: 'full', text: 'normal', motion: systemCalm ? 'reduced' : 'full' });
const value = key => (CHOICES[key].find(([name]) => name === state[key]) || CHOICES[key][0])[1];

export const calm = () => value('motion');

export function applySettings() {
  setVolume(value('sound'));
  document.documentElement.style.setProperty('--text-scale', value('text'));
  document.body.classList.toggle('calm', calm());
}

export const settingsItems = Object.keys(CHOICES).map(key => ({
  label: () => `${LABELS[key]}: ${state[key]}`,
  click: () => {
    const names = CHOICES[key].map(([name]) => name);
    state[key] = names[(names.indexOf(state[key]) + 1) % names.length];
    save('settings', state);
    applySettings();
    sfx('on');
  },
}));

// Level select version, with a two-press reset.
export function openSettings({ onReset }) {
  const buttons = settingsItems.map(item => {
    const b = h('button', { class: 'btn btn-quiet', text: item.label() });
    b.addEventListener('click', () => { item.click(); b.textContent = item.label(); });
    return b;
  });
  let sure = false;
  const reset = h('button', { class: 'btn btn-quiet danger', text: 'Reset progress' });
  reset.addEventListener('click', () => {
    if (!sure) { sure = true; reset.textContent = 'Erase all times and unlocks? Press again'; return; }
    el.close();
    onReset();
  });
  const el = h('dialog', { class: 'howto settings', 'aria-labelledby': 'settings-title' },
    h('h2', { id: 'settings-title', text: 'Settings' }),
    h('div', { class: 'stack' }, buttons, reset),
    h('button', { class: 'btn btn-primary', text: 'Done', onclick: () => el.close() }));
  el.addEventListener('close', () => el.remove());
  document.body.append(el);
  el.showModal();
}
