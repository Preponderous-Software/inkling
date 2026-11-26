// The Wager Room's puzzle: you are the model. A sentence stops before a word; spread ten chips over
// four possible next words. Surprise, in bits, is -log2 of the share of chips on the word that
// really came next: what training measures, and pushes down. Pure: no DOM, no engine.
import {FULL} from "./model.js";

export const ROUNDS = 5, CHIPS = 10;
export const bits = (p) => 0 - Math.log2(Math.max(p, 0.01));   // no chips on it at all counts as 1 in 100

// Places in the reading where the last two words were followed by at least three different words.
export function candidates(m = FULL) {
  const t = m.tokens, out = [];
  for (let i = 2; i < t.length; i++) {
    if (t[i] === "." || t[i - 1] === ".") continue;
    const map = m.tri.get(t[i - 2] + " " + t[i - 1]);
    if (map && map.size >= 3) out.push(i);
  }
  return out;
}

export function round(i, m = FULL) {
  const t = m.tokens;
  let s = i - 1;
  while (s > 0 && t[s - 1] !== ".") s--;
  const map = m.tri.get(t[i - 2] + " " + t[i - 1]);
  const opts = [...map.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((e) => e[0]).slice(0, 4);
  if (!opts.includes(t[i])) opts[3] = t[i];
  // fewer than four ever followed: fill up with common words that never did (the model bets 0 on them)
  const common = [...m.uni.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]).filter((w) => w !== "." && w !== "the");
  for (const w of common) { if (opts.length >= 4) break; if (!opts.includes(w)) opts.push(w); }
  const sum = [...map.values()].reduce((a, b) => a + b, 0);
  return {ctx: t.slice(s, i), truth: t[i], opts: opts.sort(), model: opts.map((o) => (map.get(o) || 0) / sum)};
}

// Five rounds, at least eight words apart in the reading.
export function pick(rng = Math.random, m = FULL) {
  const c = candidates(m), out = [];
  for (let tries = 0; out.length < ROUNDS && tries < 5000; tries++) {
    const i = c[Math.floor(rng() * c.length)];
    if (!out.some((p) => Math.abs(p - i) < 8)) out.push(i);
  }
  return out.map((i) => round(i, m));
}

// One round scored: your surprise and the model's.
export function score(r, chips) {
  const k = r.opts.indexOf(r.truth);
  return {you: bits((chips[k] || 0) / CHIPS), model: bits(r.model[k])};
}
