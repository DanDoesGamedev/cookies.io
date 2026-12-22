// Support chatbot that dodges every request to leave. Trick `magic_phrase`: the page's FAQ gives the phrase that ends it.
// Docked in a corner without a blur, because the page behind it is where the answer is.
import { h, fill } from '../dom.js';
import { sfx } from '../audio.js';
import { makeChat } from '../core/chat.js';

export function chat(root, trap, ctx) {
  const c = trap.copy;
  const id = `t-${trap.id}`;
  const bot = makeChat({ ...trap.params, phrase: ctx.vars.phrase });
  const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };

  const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': `Chat with ${c.name}` });
  const chips = h('div', { class: 'chips' });
  const input = h('input', { type: 'text', 'aria-label': 'Your message', placeholder: c.placeholder, autocomplete: 'off', maxlength: '120', enterkeyhint: 'send' });
  const sendBtn = h('button', { class: 'btn btn-primary', text: 'Send' });
  const box = h('form', { class: 'chat-box' }, input, sendBtn);
  const el = h('div', { class: 'trap chat', role: 'dialog', 'aria-labelledby': id },
    h('div', { class: 'chat-head' }, h('span', { class: 'avatar', 'aria-hidden': 'true', text: c.avatar }), h('h2', { id, text: c.name }), h('span', { class: 'chat-status', text: c.status })),
    log, chips, box);
  root.append(el);

  const say = (who, text) => { if (who !== 'me') sfx('blip'); log.append(h('p', { class: `msg ${who}`, text })); log.scrollTop = log.scrollHeight; };
  const setChips = list => fill(chips, list.map(t => h('button', { class: 'chip', type: 'button', text: t, onclick: () => send(t) })));

  let ended = false;
  function send(text) {
    if (ended || !text.trim()) return;
    say('me', text.trim());
    const r = bot.send(text);
    if (r.win) {
      ended = true;
      input.disabled = sendBtn.disabled = true;
      fill(chips);
      c.win.forEach((line, i) => later(ctx.tunables.chat_reply_ms * (i + 1), () => say(i === 0 ? 'bot' : 'human', line)));
      later(ctx.tunables.chat_reply_ms * (c.win.length + 2), () => { ctx.toast(c.pass_toast); ctx.done(); });
      return;
    }
    later(ctx.tunables.chat_reply_ms, () => { say('bot', r.say); if (r.chips) setChips(r.chips); });
  }
  box.addEventListener('submit', e => { e.preventDefault(); send(input.value); input.value = ''; });

  c.greeting.forEach(line => say('bot', line));
  setChips(c.chips);
  return () => { timers.forEach(clearTimeout); el.remove(); };
}
chat.docked = true; // engine: keep the page behind readable and scrollable
