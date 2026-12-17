// The Furnace's puzzle: how the Press picks a word. The model's bets are fixed; temperature decides
// how it draws from them. At 0 it always takes the top word (the same sentence every time); around
// 0.7 to 1 it mostly takes likely words but varies; well above 1 rare words get real chances and the
// writing falls apart. Each job asks for a kind of writing, and only some temperatures suit it.
// Pure: no DOM, no engine.
import * as M from "./model.js";

export const SETTINGS = [0, 0.3, 0.7, 1.0, 1.6, 2.6];
export const DRAWS = 3;
// The heat the Press writes the Page at once it runs: fixed in the band for a fresh line that makes
// sense, because the last job leaves the furnace far too hot for that.
export const PAGE_HEAT = 0.8;

export const JOBS = [
  {prompt: "the soup", lo: 0, hi: 0, title: "The same line every night",
    ask: "The kitchen wants its soup sign printed exactly the same way every time.",
    tooHot: "At this heat the line can come out different each time. A sign that changes every night is no good: cool the furnace right down."},
  {prompt: "the captain", lo: 0.7, hi: 1.0, title: "A fresh line that makes sense",
    ask: "The Page needs a new line about the captain: different each time, but still sensible.",
    tooCold: "Too cold: the Press keeps going back to its favourite words. Warm it up so it takes its second or third choice more often.",
    tooHot: "Some of those draws don't make sense. Cool it a little: keep the variety, lose the nonsense."},
  {prompt: "the ship", lo: 1.6, hi: 9, title: "Surprise me",
    ask: "A poet wants the oddest lines the Press can make, words it would almost never pick.",
    tooCold: "Those lines are too ordinary. Turn the heat up until rare words start winning."},
];

// The model's bets for the next word at a temperature: the top n words and everything else.
export function bars(m, prompt, temperature, n = 6) {
  const d = M.dist(m, M.words(prompt), Math.max(temperature, 0.0001));
  const top = d.items.slice(0, n).map((it) => ({w: it.w, p: temperature <= 0.05 ? (it === d.items[0] ? 1 : 0) : it.p}));
  const rest = Math.max(0, 1 - top.reduce((a, b) => a + b.p, 0));
  return {top, rest};
}

// Three lines drawn at a temperature.
export function draw(m, prompt, temperature, rng) {
  return Array.from({length: DRAWS}, () => [...M.words(prompt), ...M.generate(m, prompt, temperature, 0, rng)]);
}

// Is this temperature right for the job? {ok, msg}
export function judge(job, temperature) {
  if (temperature >= job.lo && temperature <= job.hi) return {ok: true};
  return {ok: false, msg: temperature < job.lo ? job.tooCold : job.tooHot};
}
