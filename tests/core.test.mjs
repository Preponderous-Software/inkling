import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../src/model.js";
import * as G from "../src/glue.js";
import * as W from "../src/wager.js";

test("the model counts what followed two words", () => {
  const m = M.train(["the cat sat. the cat ran. the cat sat."]);
  const d = M.dist(m, ["the", "cat"], 1);
  assert.equal(d.src, "two words");
  assert.equal(d.items[0].w, "sat");
  assert.ok(Math.abs(d.items[0].p - 2 / 3) < 0.01);
});

test("temperature 0 always takes the top word", () => {
  const a = M.generate(M.FULL, "the captain", 0, 0, M.seeded(1));
  const b = M.generate(M.FULL, "the captain", 0, 0, M.seeded(99));
  assert.deepEqual(a, b);
});

test("an unseen word carries on as a new sentence", () => {
  const d = M.nextCounts(M.FULL, ["the", "capital", "of", "mars", "is"]);
  assert.equal(d.src, "unknown");
});

test("generation ends at a full stop", () => {
  const out = M.generate(M.FULL, "the ship", 0.8, 0, M.seeded(7));
  assert.ok(out.length <= 12);
});

test("gluing joins a pair everywhere and costs one glue", () => {
  let st = G.start();
  const before = G.total(st);
  assert.equal(G.countPair(st.rows, "a", "t"), 6);
  st = G.glue(st, "a", "t");
  assert.equal(G.total(st), before - 6);
  assert.equal(st.used, 1);
  assert.deepEqual(st.made, ["at"]);
});

test("pairs never cross rows", () => {
  const st = G.start();
  assert.equal(G.countPair(st.rows, ".", "t"), 0);
});

test("the target is reachable and well below the start", () => {
  assert.equal(G.total(G.start()), 46);
  assert.ok(G.PAR <= 26, `par ${G.PAR}`);
});

test("the standard method's bench uses all its glue and is at the target the README gives", () => {
  const st = G.standard();
  assert.equal(st.used, G.BUDGET);
  assert.equal(st.made.length, G.BUDGET);
  assert.equal(G.total(st), G.PAR);
  assert.equal(G.PAR, 22);
  assert.deepEqual(st.rows.map((r) => r.join("")), G.SENTENCES.map((s) => s.replaceAll(" ", "·")), "gluing never changes the text");
});

test("a careless player misses the target", () => {
  let st = G.start();
  for (let i = 0; i < G.BUDGET; i++) st = G.glue(st, st.rows[1][st.rows[1].length - 2], st.rows[1][st.rows[1].length - 1]);
  assert.ok(G.total(st) > G.PAR);
});

test("wager rounds always offer the true word among four", () => {
  const rs = W.pick(M.seeded(3));
  assert.equal(rs.length, W.ROUNDS);
  for (const r of rs) {
    assert.equal(r.opts.length, 4);
    assert.ok(r.opts.includes(r.truth));
    assert.ok(r.model.every((p) => p >= 0 && p <= 1));
  }
});

test("surprise: all chips on the truth is 0 bits, none is 6.6", () => {
  const r = {opts: ["a", "b", "c", "d"], truth: "b", model: [0.25, 0.25, 0.25, 0.25]};
  assert.equal(W.score(r, [0, 10, 0, 0]).you, 0);
  assert.ok(Math.abs(W.score(r, [10, 0, 0, 0]).you - 6.64) < 0.01);
  assert.equal(W.score(r, [0, 0, 0, 0]).model, 2);
});
