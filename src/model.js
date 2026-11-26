// Inkling's language model: a word trigram counter. It has read the three piles of writing below,
// and to guess the next word it looks at the last two words and counts what followed them. If it
// never saw those two words together it falls back to the last word alone, and if it never saw that
// either, it carries on as if a new sentence had started (it has no way to say "I don't know").
// Pure: no DOM, no engine. The writing was written for Inkling (CC0).

export const PILES = [
  {id: "sea", name: "Sea voyages", text: `the captain looked at the sea. the sea was calm and grey. the ship sailed north at dawn. the captain called to the crew. the crew pulled the ropes. the wind was cold and the sea was rough. the ship sailed past the rocks. the captain looked at the map. the map showed an island in the north. the crew saw the island at dusk. the sea was dark and the wind was loud. the ship needs a new sail. the captain said the storm was coming. the crew tied the sail to the mast. the storm hit the ship at night. the waves were tall and the ship rocked. in the morning the sea was calm. the captain smiled at the crew. the island had a small harbour. the ship sailed into the harbour.`},
  {id: "kitchen", name: "Kitchen notes", text: `the soup needs more salt. the soup was hot and thick. the cook stirred the soup. the cook cut the onions. the bread was warm and soft. the baker made the bread at dawn. the soup needs a little pepper. the cook added the carrots to the pot. the pot was on the fire. the kitchen was warm and loud. the baker said the oven was hot. the cook tasted the soup. the soup was good. the bread needs more time in the oven. the cook washed the pot. the baker sold the bread at the market. the onions were sweet and soft. the cook smiled at the baker. the soup needs fresh herbs. the kitchen smelled of bread and soup.`},
  {id: "village", name: "Village diary", text: `today the village was quiet. the baker opened the shop at dawn. the children played by the river. the river was cold and fast. the old man sat by the door. the market was busy today. the farmer sold apples at the market. the dog slept by the fire. today it was cold and grey. the children ran to the market. the old man told a story about the sea. the farmer said the rain was coming. the rain hit the roofs at night. in the morning the river was high. the village was quiet and wet. the baker gave the children bread. the dog ran to the river. the old man smiled at the children. today the market was quiet. the farmer looked at the sky.`},
];

export const words = (s) => s.toLowerCase().replace(/([.,])/g, " $1 ").split(/\s+/).filter(Boolean);

export function train(texts) {
  const uni = new Map(), bi = new Map(), tri = new Map(), tokens = [];
  const inc = (m, k, n) => { let x = m.get(k); if (!x) { x = new Map(); m.set(k, x); } x.set(n, (x.get(n) || 0) + 1); };
  for (const t of texts) {
    const w = [".", ...words(t)];
    for (let i = 1; i < w.length; i++) {
      uni.set(w[i], (uni.get(w[i]) || 0) + 1);
      inc(bi, w[i - 1], w[i]);
      if (i >= 2) inc(tri, w[i - 2] + " " + w[i - 1], w[i]);
    }
    tokens.push(...w);
  }
  return {uni, bi, tri, tokens, vocab: [...uni.keys()].sort()};
}

export function nextCounts(m, ctx) {
  const a = ctx[ctx.length - 2], b = ctx[ctx.length - 1] ?? ".";
  if (a !== undefined && m.tri.has(a + " " + b)) return {src: "two words", map: m.tri.get(a + " " + b)};
  if (m.bi.has(b)) return {src: "one word", map: m.bi.get(b)};
  return {src: "unknown", map: m.bi.get(".")};
}

// Probabilities for the next word, most likely first. temperature 0 always takes the top word;
// topK (0 = off) keeps only the K most likely. ALPHA gives every word a tiny chance, which a high
// temperature magnifies into nonsense.
export const ALPHA = 0.0005;
export function dist(m, ctx, temperature = 1, topK = 0) {
  const {src, map} = nextCounts(m, ctx);
  let items = m.vocab.map((w) => ({w, c: (map.get(w) || 0) + ALPHA}));
  items.sort((x, y) => y.c - x.c || (x.w < y.w ? -1 : 1));
  if (temperature <= 0.05) return {src, items: [{...items[0], p: 1}]};
  for (const it of items) it.l = Math.log(it.c) / temperature;
  if (topK) items = items.slice(0, topK);
  const mx = items[0].l; let s = 0;
  for (const it of items) { it.p = Math.exp(it.l - mx); s += it.p; }
  for (const it of items) it.p /= s;
  return {src, items};
}

export function sample(items, rng = Math.random) {
  let r = rng();
  for (const it of items) { r -= it.p; if (r <= 0) return it.w; }
  return items[items.length - 1].w;
}

export function generate(m, prompt, temperature = 0.8, topK = 0, rng = Math.random, max = 12) {
  const ctx = words(prompt), out = [];
  for (let i = 0; i < max; i++) {
    const w = sample(dist(m, ctx, temperature, topK).items, rng);
    ctx.push(w); out.push(w);
    if (w === ".") break;
  }
  return out;
}

export const FULL = train(PILES.map((p) => p.text));

// A seeded random number generator (mulberry32), for tests and the driven screenshots.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
