// Scripted support bot: keyword replies from data, no AI. No DOM.
export const normalise = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function makeChat({ phrase, replies, fallback }) {
  const has = (text, key) => ` ${text} `.includes(` ${normalise(key)} `);
  let misses = 0;
  const used = new Map(); // reply row -> how many times it has fired, so its lines take turns
  return {
    // { win: true } for the magic phrase, else { say, chips }
    send(message) {
      const text = normalise(message);
      if (has(text, phrase)) return { win: true };
      const row = replies.find(r => r.match.some(k => has(text, k)));
      if (!row) return { say: fallback[misses++ % fallback.length] };
      const n = used.get(row) || 0;
      used.set(row, n + 1);
      return { say: row.say[n % row.say.length], chips: row.chips };
    },
  };
}
