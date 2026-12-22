// The daily run: one page from each level, in level order, so it gets harder at the same pace every day.
import { makeRng } from '../rng.js';

export const utcDate = (now = new Date()) => now.toISOString().slice(0, 10);
export const dailySeed = date => `daily/${date}`;
export function dailyPages(levels, date) {
  const rng = makeRng(dailySeed(date));
  return levels.map(level => ({ level, id: rng.fork(level.id).pick(level.pages) }));
}
