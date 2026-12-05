import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../src/model.js";
import * as F from "../src/furnace.js";
import * as S from "../src/stacks.js";
import * as Walk from "../src/kit/walk.js";
import * as World from "../src/world.js";

test("the Furnace: temperature 0 always writes the same line; heat spreads the bets", () => {
  const a = F.draw(M.FULL, "the soup", 0, M.seeded(1)), b = F.draw(M.FULL, "the soup", 0, M.seeded(9));
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map((l) => l.join(" "))).size, 1);
  const cold = F.bars(M.FULL, "the captain", 0.3), hot = F.bars(M.FULL, "the captain", 2.6);
  assert.ok(cold.top[0].p > hot.top[0].p, "the top word's share falls as it heats");
  assert.ok(hot.rest > cold.rest, "everything else gains as it heats");
});

test("each Furnace job takes exactly the settings in its band", () => {
  for (const job of F.JOBS) {
    const ok = F.SETTINGS.filter((t) => F.judge(job, t).ok);
    assert.ok(ok.length >= 1, job.title);
    assert.ok(ok.length < F.SETTINGS.length, `${job.title}: some setting must be wrong`);
    for (const t of F.SETTINGS) if (!F.judge(job, t).ok) assert.ok(F.judge(job, t).msg, `${job.title} at ${t} explains why`);
  }
});

test("the Stacks: each question needs one book; the right three answer from reading, the starting shelf doesn't", () => {
  S.ORDERS.forEach((order, i) => {
    const need = [...new Set(order.questions.map((q) => S.needs(q).id))];
    assert.equal(need.length, S.SLOTS, `order ${i + 1} needs three different books`);
    assert.equal(S.check(need, i).solved, true);
    assert.equal(S.check(S.START, i).solved, false, `order ${i + 1} can't be solved with tonight's starting shelf`);
  });
});

test("a question it never read still gets a fluent answer (it can't say I don't know)", () => {
  const a = S.answer(S.ALL, S.TRAP);
  assert.equal(a.read, false);
  assert.ok(a.words.length >= 2);
  const g = S.check(S.START, 0).answers[2];   // the gardener, with no garden book
  assert.equal(g.read, false);
  assert.ok(g.words.length >= 2);
});

test("you can walk from the hall into every room", () => {
  const world = World.collision();
  const routes = {
    cut: [[-4, 0], [-10.5, 0], [-14, 0]],
    bet: [[4, 0], [10.5, 0], [14, 0]],
    furn: [[-World.SDOOR.x, 4.5], [-World.SDOOR.x, 10.5], [(World.FURN.x0 + World.FURN.x1) / 2, 13]],
    stack: [[World.SDOOR.x, 4.5], [World.SDOOR.x, 10.5], [(World.STACK.x0 + World.STACK.x1) / 2, 13]],
  };
  for (const [room, route] of Object.entries(routes)) {
    let me = Walk.spawn(World.SPAWN.x, World.SPAWN.z, 0);
    for (const [tx, tz] of route) {
      for (let i = 0; i < 600 && Math.hypot(me.x - tx, me.z - tz) > 0.15; i++) {
        const yaw = Math.atan2(-(tz - me.z), -(tx - me.x));
        me = Walk.step({...me, yaw}, {forward: 1, right: 0}, 1 / 30, world);
      }
      assert.ok(Math.hypot(me.x - tx, me.z - tz) < 0.3, `${room}: reached (${tx}, ${tz}), stuck at (${me.x.toFixed(2)}, ${me.z.toFixed(2)})`);
    }
    assert.equal(World.roomAt(me.x, me.z), room);
  }
});
