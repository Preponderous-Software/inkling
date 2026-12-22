// The Cutting Room's puzzle: byte-pair merging, the way real tokenizers are built. The text starts
// as single letters (· is a space). Gluing a pair joins it everywhere it appears, so each glue
// adds one token to the vocabulary and makes the text fewer tokens long. Each sentence is its own
// row; pairs never cross from one row to the next. Pure: no DOM, no engine.

export const SENTENCES = ["the cat sat on the mat.", "the rat sat on the cat."];
export const BUDGET = 6;

export const cells = (s) => [...s].map((c) => (c === " " ? "·" : c));
export function start() { return {rows: SENTENCES.map(cells), used: 0, made: []}; }
export const total = (st) => st.rows.reduce((n, r) => n + r.length, 0);

export function mergeRow(row, a, b) {
  const out = [];
  for (let i = 0; i < row.length; i++) {
    if (i < row.length - 1 && row[i] === a && row[i + 1] === b) { out.push(a + b); i++; } else out.push(row[i]);
  }
  return out;
}
export function countPair(rows, a, b) {
  let n = 0;
  for (const row of rows) for (let i = 0; i < row.length - 1; i++) if (row[i] === a && row[i + 1] === b) { n++; i++; }
  return n;
}
export function glue(st, a, b) {
  if (st.used >= BUDGET) return st;
  return {rows: st.rows.map((r) => mergeRow(r, a, b)), used: st.used + 1, made: [...st.made, a + b]};
}

// The most common pair right now (ties: the first one met), as the standard method picks.
export function commonest(rows) {
  const c = new Map(); let best = null, bn = 0;
  for (const row of rows) for (let i = 0; i < row.length - 1; i++) {
    const k = row[i] + "\u0000" + row[i + 1], n = (c.get(k) || 0) + 1;
    c.set(k, n);
    if (n > bn) { bn = n; best = [row[i], row[i + 1]]; }
  }
  return best;
}
// The bench as the standard method leaves it: the commonest pair glued each time, until the glue runs out.
export function standard() {
  let st = start();
  while (st.used < BUDGET) { const [a, b] = commonest(st.rows); st = glue(st, a, b); }
  return st;
}
// The target: how many pieces the standard method reaches with the same budget.
export const par = () => total(standard());
export const PAR = par();
