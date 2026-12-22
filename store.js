// Saved data, one JSON value per slot. Never throws: private windows and blocked storage just forget.
// (Yes, a game about cookies stores nothing in cookies.)
const PREFIX = 'cookies.v1.';

export function load(slot, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(PREFIX + slot)) }; }
  catch { return { ...fallback }; }
}

export function save(slot, value) {
  try { localStorage.setItem(PREFIX + slot, JSON.stringify(value)); } catch { /* not saved, still playable */ }
}
