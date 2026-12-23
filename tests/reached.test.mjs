// The play milestones the arcade counts. game.js needs a browser, so the call sites are checked in its
// source: each sits where the thing is done in play (tools/shots.cjs plays the rooms for real).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reached} from "../src/reached.js";

const game = readFileSync(new URL("../src/game.js", import.meta.url), "utf8");

test("each milestone is announced once, straight after the thing is done", () => {
  for (const [line, id] of [["state.glue = G.glue(st, a, b);", "first-glue"], ["state.solved.cut = true; save();", "cutting-room-solved"],
    ["state.solved.bet = true; save();", "wager-room-solved"], ["state.solved.furn = true; save();", "furnace-solved"],
    ["state.solved.stack = true; save();", "stacks-solved"], ["state.ended = true; save();", "press-running"]]) {
    assert.ok(new RegExp(`${line.replace(/[().]/g, "\\$&")}\\n +reached\\("${id}"\\);`).test(game), id);
  }
  assert.equal(game.match(/\breached\("/g).length, 6);
});

test("the event fires on the page window and never throws", () => {
  assert.doesNotThrow(() => reached("first-glue"));
  const got = [];
  globalThis.window = new EventTarget();
  window.addEventListener("arcade:reached", (e) => got.push(e.detail));
  try { reached("first-glue"); } finally { delete globalThis.window; }
  assert.deepEqual(got, ["first-glue"]);
});
