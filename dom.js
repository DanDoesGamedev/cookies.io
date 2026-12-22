// Tiny DOM helpers shared by the engine and trap components.
import { sfx } from './audio.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`), sv);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids(children));
  return el;
}

const kids = list => list.flat(Infinity).filter(c => c != null && c !== false);

// Replaces an element's children. Nested arrays are fine; null, undefined and false are skipped.
export function fill(el, ...children) {
  el.replaceChildren(...kids(children));
  return el;
}

// Keyboard activation of a <button> fires click with detail 0 and no pointer type.
export const isKeyboardClick = e => e.detail === 0 && !e.pointerType;

export function shake(el) {
  sfx('nope');
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// Fills {name} slots in a line of copy.
export const template = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
