// Inkling: a first-person game about how language models write. The Press Hall and two rooms:
// the Cutting Room (tokens) and the Wager Room (next-word probabilities). Built on Tangle's engine
// host (engine/host.cpp, Strata's web kit); the walking, camera and card code follow Tangle's.
import {v3, MeshBuilder} from "./geom.js";
import * as Walk from "./walk.js";
import * as World from "./world.js";
import * as Text from "./text.js";
import * as Audio from "./audio.js";
import * as M from "./model.js";
import * as G from "./glue.js";
import * as Wg from "./wager.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const driven = params.get("drive") === "1";
const rng = driven ? M.seeded(7) : Math.random;
const canvas = $("view");
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
};
const SAVE_KEY = "inkling.v1", SETTINGS_KEY = "inkling.settings";
const touchFirst = matchMedia("(pointer: coarse)").matches;
const MIN_HFOV = 74;
let ambient = 0.45, fovNow = 66;

if (params.has("new")) store.set("inkling.v1", "{}");  // play-inkling.bat new
const read = (k) => { try { return JSON.parse(store.get(k) || "{}"); } catch (e) { return {}; } };
const saved = read(SAVE_KEY);
const settings = Object.assign({sens: 1, invert: false, sound: true, fov: 66, text: 1}, read(SETTINGS_KEY));
document.documentElement.style.setProperty("--ui", settings.text);

const newWager = () => ({rounds: Wg.pick(rng), r: 0, chips: [0, 0, 0, 0], revealed: false, you: 0, model: 0});
const state = {
  solved: {cut: !!(saved.solved && saved.solved.cut), bet: !!(saved.solved && saved.solved.bet)},
  ended: !!saved.ended,
  glue: G.start(), cutMsg: "", cutGood: false,
  wager: newWager(), betMsg: "", betGood: false,
  seenRooms: new Set(saved.seenRooms || []),
  room: "hub", card: "title", frames: 0,
  page: {written: [], current: [], next: 0, pause: 0},
};
const pressOn = () => state.solved.cut && state.solved.bet;
const hasProgress = state.solved.cut || state.solved.bet || state.seenRooms.size > 0;
function save() {
  store.set(SAVE_KEY, JSON.stringify({solved: state.solved, ended: state.ended, seenRooms: [...state.seenRooms],
    pose: {x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch}}));
}
function saveSettings() { store.set(SETTINGS_KEY, JSON.stringify(settings)); }

const collide = World.collision();
let me = Walk.spawn(World.SPAWN.x, World.SPAWN.z, World.SPAWN.yaw, World.SPAWN.pitch);
if (saved.pose && Number.isFinite(saved.pose.x)) me = Walk.spawn(saved.pose.x, saved.pose.z, saved.pose.yaw, saved.pose.pitch || 0);
let mod = null, kit = null;

// ------------------------------------------------------------------ engine plumbing (engine/host.cpp)
function heap() { return new Uint8Array(mod.HEAPF32.buffer); }
function put(typed) {
  const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
  const ptr = mod._malloc(Math.max(bytes.length, 4));
  heap().set(bytes, ptr);
  return ptr;
}
function texture(slot, img) {
  const ptr = put(new Uint8Array(img.rgba.buffer, img.rgba.byteOffset, img.rgba.byteLength));
  try { return mod._tangle_texture(slot, img.w, img.h, ptr, 0); } finally { mod._free(ptr); }
}
const MESH_UNLIT = 1, LATE = 0x10000;
function mesh(slot, mb, textureSlot = -1, flags = 0) {
  const p = put(new Float32Array(mb.positions)), n = put(new Float32Array(mb.normals));
  const c = put(new Float32Array(mb.colors)), u = mb.uvs.length ? put(new Float32Array(mb.uvs)) : 0;
  const i = put(new Uint32Array(mb.indices));
  try {
    const bad = mod._tangle_mesh(slot, p, n, c, u, mb.positions.length / 3, i, mb.indices.length, textureSlot, flags);
    if (bad && mb.positions.length) console.error(`inkling: the engine refused mesh slot ${slot}`);
    return bad;
  } finally { [p, n, c, u, i].forEach((x) => x && mod._free(x)); }
}
function rows(fn, list) {
  const flat = new Float32Array(list.flat());
  const ptr = put(flat.length ? flat : new Float32Array(1));
  try { fn(ptr, list.length); } finally { mod._free(ptr); }
}

// ------------------------------------------------------------------ building the house
const SLOT = {shells: 1, props: 2, page: 10, start: 11, log: 12, next: 13, door1: 14, door2: 15,
  cutPlaque: 20, cutBoard: 21, row0: 22, row1: 23, betPlaque: 30, betBoard: 31, betStrip: 32};

function panelMesh(slot, spec, c, normal) {
  texture(slot, Text.plaque(document, spec));
  const m = new MeshBuilder();
  m.panel(c, normal, spec.w, spec.h);
  mesh(slot, m, slot, MESH_UNLIT);
}
function boardMesh(slot, img, c, normal, w, h, up) {
  texture(slot, img);
  const m = new MeshBuilder();
  m.panel(c, normal, w, h, up);
  mesh(slot, m, slot, MESH_UNLIT);
}

function buildScene() {
  mesh(SLOT.shells, World.buildShells(), -1, LATE);
  mesh(SLOT.props, World.buildProps());
  const H = World.HUB;
  panelMesh(SLOT.start, Text.PLAQUES.start, [-4.86, 2.6, H.z0 + 0.03], [0, 0, 1]);
  panelMesh(SLOT.next, Text.PLAQUES.next, [0, 2.75, H.z1 - 0.03], [0, 0, -1]);
  panelMesh(SLOT.door1, Text.PLAQUES.door1, [H.x0 + 0.03, 1.75, -2.6], [1, 0, 0]);
  panelMesh(SLOT.door2, Text.PLAQUES.door2, [H.x1 - 0.03, 1.75, -2.6], [-1, 0, 0]);
  panelMesh(SLOT.cutPlaque, Text.PLAQUES.cut, [-11.9, 1.85, World.CUT.z0 + 0.03], [0, 0, 1]);
  panelMesh(SLOT.betPlaque, Text.PLAQUES.bet, [11.9, 1.85, World.BET.z0 + 0.03], [0, 0, 1]);
  refreshLog();
  refreshPage();
  refreshTape();
  refreshCutBoard();
  refreshBet();
  refreshLights();
  refreshItems();
  refreshPoints();
}

function refreshLog() { panelMesh(SLOT.log, Text.logPlaque(state.solved), [4.86, 2.6, World.HUB.z0 + 0.03], [0, 0, 1]); }

// ------------------------------------------------------------------ the Page
const STALLED = ["the", "captain", "looked", "at", "the"];
function refreshPage() {
  let status, lines, good = false;
  const asLetters = (ws) => ws.flatMap((w, i) => [...(i ? "·" : "") + w].map((ch) => ({text: ch, key: ch})));
  if (pressOn()) {
    status = "Running: one word at a time.";
    good = true;
    lines = [...state.page.written.slice(-2).map((s) => s.map((w) => ({text: w}))), [...state.page.current.map((w) => ({text: w})), {text: " ", cursor: true}]];
  } else if (state.solved.cut) {
    status = "Stopped. Type set, but it can't tell which word comes next.";
    lines = [[...STALLED.map((w) => ({text: w})), {text: " ? ", cursor: true}]];
  } else if (state.solved.bet) {
    status = "Stopped. It can guess, but the type is still loose letters.";
    lines = [[...asLetters(STALLED), {text: " ? ", cursor: true}]];
  } else {
    status = "Stopped. Loose letters, and no idea what comes next.";
    lines = [[...asLetters(STALLED), {text: " ? ", cursor: true}]];
  }
  const P = World.PAGE;
  boardMesh(SLOT.page, Text.page(document, {status, lines, good}), P.c, [0, 0, 1], P.w, P.h);
}
// While the Press runs: a word every 0.45 s, a pause at each full stop, then a new sentence.
function pageTick(t) {
  const p = state.page;
  if (t < p.next) return;
  if (!p.queue || !p.queue.length) {
    if (p.current.length) { p.written.push(p.current); p.current = []; p.next = t + 1.6; refreshPage(); return; }
    const opener = ["the captain", "the cook", "the old man", "the ship", "the baker", "today the"][Math.floor(rng() * 6)];
    p.queue = [...M.words(opener), ...M.generate(M.FULL, opener, 0.8, 0, rng)];
  }
  p.current.push(p.queue.shift());
  p.next = t + 0.45;
  Audio.cue("click");
  refreshPage();
  if (!p.queue.length && !state.ended && state.room === "hub" && p.written.length >= 1) {
    state.ended = true; save();
    setTimeout(() => debrief({
      title: "The Press is writing again.",
      what: "Watch the Page. For each word it looks at the last two, bets on what comes next the way you did in the Wager Room, rolls a die weighted by those bets, and prints the winner as a token like the ones you glued. Then it does it again. Every sentence on the Page comes out of that loop.",
      why: "Real language models run the same loop. They use a huge neural network instead of counting, look back over thousands of tokens instead of two, and have read trillions of words instead of sixty sentences. That's the end of this first build. The Furnace, the Stacks, the Gallery and the Polishing Room come next (see the plaque behind you).",
    }), 1400);
  }
}

// ------------------------------------------------------------------ Room 1: the Cutting Room
let gapSel = null;   // {r, k}: the gap you're aiming at, after token k of row r
function refreshTape() {
  for (const r of [0, 1]) {
    const row = state.glue.rows[r], cells = G.SENTENCES[r].length;
    const img = Text.tapeRow(document, {row, cells, sel: gapSel && gapSel.r === r ? gapSel.k : null});
    const w = cells * World.CELL, zc = World.CELL_Z0 - w / 2;
    boardMesh(SLOT.row0 + r, img, [World.ROW_X[r], World.TOP_Y + 0.004, zc], [0, 1, 0], w, World.BLOCK.depth, [-1, 0, 0]);
  }
}
function refreshCutBoard() {
  const st = state.glue;
  const img = Text.cutBoard(document, {tokens: G.total(st), left: G.BUDGET - st.used, target: G.PAR, made: st.made, message: state.cutMsg, good: state.cutGood});
  const B = World.CUT_BOARD;
  boardMesh(SLOT.cutBoard, img, B.c, [1, 0, 0], B.w, B.h);
}
function glueAt(r, k) {
  if (state.solved.cut) { say("The type is set. The Press has what it needs from this room.", 3500); return; }
  const st = state.glue;
  if (st.used >= G.BUDGET) { Audio.cue("nope"); say("No glue left. Press the red button at the end of the bench to start over.", 4500, true); return; }
  const a = st.rows[r][k], b = st.rows[r][k + 1], n = G.countPair(st.rows, a, b);
  state.glue = G.glue(st, a, b);
  Audio.cue("click");
  const left = G.BUDGET - state.glue.used, total = G.total(state.glue);
  state.cutMsg = `Glued “${a}” + “${b}” in ${n} place${n === 1 ? "" : "s"}: ${n} fewer piece${n === 1 ? "" : "s"}.`;
  state.cutGood = n > 1;
  if (total <= G.PAR) { refreshTape(); refreshCutBoard(); refreshItems(); solveCut(); return; }
  if (left === 0) {
    state.cutMsg = `Out of glue at ${total} pieces; the target is ${G.PAR}. Start over, and glue the pairs that turn up most.`;
    state.cutGood = false;
    Audio.cue("nope");
    say("Out of glue, and still too many pieces. Press the red button at the end of the bench to start over.", 6000, true);
    say("Tip: before gluing, look for the pair that appears most often. Gluing a rare pair saves only one piece.", 7000);
    objective("Start over (the red button at the bench's end), then glue the commonest pairs first.");
  } else if (state.glue.used === 1 && n < 3) say("That pair only shows up a few times. Look for pairs that turn up all over the bench.", 5500);
  refreshTape(); refreshCutBoard(); refreshItems();
}
function resetBench() {
  if (state.solved.cut) return;
  state.glue = G.start(); state.cutMsg = "Fresh letters. 6 glues."; state.cutGood = true;
  Audio.cue("open");
  refreshTape(); refreshCutBoard(); refreshItems();
  objective(`Glue pairs of blocks until the bench has ${G.PAR} pieces or fewer.`);
}
function solveCut() {
  state.solved.cut = true; save();
  state.cutMsg = `${G.total(state.glue)} pieces: the type is set. The Press can use these tokens.`; state.cutGood = true;
  refreshCutBoard(); refreshLog(); refreshPage(); refreshLights();
  Audio.cue("solve");
  const made = state.glue.made.map((t) => `“${t}”`).join(", ");
  debrief({
    title: "You built a tokenizer.",
    what: `You glued the commonest pairs of letters into bigger pieces (${made}) and the bench shrank from 46 pieces to ${G.total(state.glue)}. Those pieces are tokens. Real tokenizers are built exactly this way: glue the commonest pair, again and again, across billions of words, until there are 50,000 to 200,000 tokens. Common words end up as one token; rare words as several.`,
    why: "A model never sees letters, only tokens, and fewer tokens means more text fits in what it can look at. It also explains a famous slip: asked how many r's are in “strawberry”, a model sees something like str + aw + berry, three tokens and not ten letters, so it has to guess.",
  });
  after(() => objective(state.solved.bet ? "Go back to the Press Hall and watch the Page." : "Back to the hall, then through the far door: Room 2, the Wager Room."));
}

// ------------------------------------------------------------------ Room 2: the Wager Room
function refreshBet() {
  const w = state.wager, R = w.rounds[w.r], left = Wg.CHIPS - w.chips.reduce((a, b) => a + b, 0);
  let result = null;
  if (R && w.revealed) {
    const s = Wg.score(R, w.chips), k = R.opts.indexOf(R.truth);
    result = {truth: R.truth, chips: w.chips[k], you: s.you, model: s.model};
  }
  const img = Text.betBoard(document, {ctx: R ? R.ctx : null, round: w.r, rounds: Wg.ROUNDS, left, result, totals: {you: w.you, model: w.model}, message: state.betMsg, good: state.betGood});
  const B = World.BET_BOARD;
  boardMesh(SLOT.betBoard, img, B.c, [-1, 0, 0], B.w, B.h);
  // the labels along the far edge of the table, tilted back toward you
  const T = World.TABLE, width = T.z1 - T.z0, at = (z) => z - T.z0;
  const labels = R ? R.opts.map((o, k) => ({text: o, at: at(World.SLOT_Z[k]), color: w.revealed && o === R.truth ? "#7fd99a" : "#f1ece2"})) : [];
  labels.push({text: "TAKE BACK", at: at(World.TAKE.z), color: "#f2b35a"}, {text: w.revealed ? "NEXT" : "REVEAL", at: at(World.REVEAL.z), color: "#f2b35a"});
  texture(SLOT.betStrip, Text.strip(document, labels, width));
  const m = new MeshBuilder();
  m.panel([T.x1 - 0.03, T.h + 0.14, 0], v3.norm([-0.55, 0.84, 0]), width, 0.24);
  mesh(SLOT.betStrip, m, SLOT.betStrip, MESH_UNLIT);
}
function chip(k) {
  const w = state.wager;
  if (state.solved.bet && !w.rounds[w.r]) return;
  if (w.revealed) { say("Press NEXT (on the right) for the next sentence.", 3000); Audio.cue("nope"); return; }
  if (w.chips.reduce((a, b) => a + b, 0) >= Wg.CHIPS) { Audio.cue("nope"); say("All ten chips are down. TAKE BACK (on the left) to move them, or REVEAL (on the right).", 4500); return; }
  w.chips[k]++; Audio.cue("click"); state.betMsg = "";
  refreshBet(); refreshItems();
}
function takeBack() {
  const w = state.wager;
  if (w.revealed || !w.rounds[w.r]) return;
  w.chips = [0, 0, 0, 0]; Audio.cue("open"); state.betMsg = "Chips back in your hand.";
  state.betGood = true; refreshBet(); refreshItems();
}
function reveal() {
  const w = state.wager, R = w.rounds[w.r];
  if (!R) return;
  if (w.revealed) {
    w.r++; w.revealed = false; w.chips = [0, 0, 0, 0]; state.betMsg = "";
    if (w.r >= Wg.ROUNDS) { solveBet(); return; }
    Audio.cue("open"); refreshBet(); refreshItems(); refreshPoints();
    objective(`Round ${w.r + 1} of ${Wg.ROUNDS}: place all ten chips, then REVEAL.`);
    return;
  }
  const placed = w.chips.reduce((a, b) => a + b, 0);
  if (placed < Wg.CHIPS) { Audio.cue("nope"); state.betMsg = `Place all ten chips first (${Wg.CHIPS - placed} left).`; state.betGood = false; refreshBet(); return; }
  const s = Wg.score(R, w.chips);
  w.revealed = true; w.you += s.you; w.model += s.model;
  state.betGood = s.you <= s.model + 0.3;
  state.betMsg = s.you === 0 ? "All your chips were on it: no surprise at all." : s.you >= 6 ? "No chips on it at all: as surprised as can be." : state.betGood ? "Good bet: about as sure as the model was." : "The grey posts show how the model bet, from what it read.";
  Audio.cue(s.you < 1.5 ? "gate" : "click");
  refreshBet(); refreshItems(); refreshPoints();
  if (w.r === 0) say("The grey post by each stack is the model's bet: its share of the times it saw each word come next.", 7000);
}
function solveBet() {
  const w = state.wager;
  state.solved.bet = true; save();
  state.betMsg = "Five rounds played. The Press knows how to bet."; state.betGood = true;
  refreshBet(); refreshItems(); refreshPoints(); refreshLog(); refreshPage(); refreshLights();
  Audio.cue("solve");
  debrief({
    title: "You were the model.",
    what: `Five times you spread ten chips over the words that might come next. Your total surprise was ${w.you.toFixed(1)} bits; the counting model's was ${w.model.toFixed(1)}. Surprise measures how little you'd bet on what really came next: 0 bits if every chip was on it, 6.6 if none was.`,
    why: "This is the whole job of a language model: put a probability on every possible next token. Training measures exactly this surprise and nudges the model, over trillions of words, to be a little less surprised each time. Spreading your bets is safer than all on one: a sure bet that's wrong costs the most, so models learn to hedge.",
  });
  after(() => objective(state.solved.cut ? "Go back to the Press Hall and watch the Page." : "Back to the hall, then through the far door: Room 1, the Cutting Room."));
}

// ------------------------------------------------------------------ items, points, lights
let pressed = {id: null, until: 0};
function refreshItems(now = 0) {
  const items = [];
  const lit = (id) => focus && focus.id === id, down = (id) => pressed.id === id && now < pressed.until;
  const glow = (col, id) => (lit(id) ? col.map((c) => Math.min(1, c * 1.3 + 0.05)) : col);
  // the letter blocks: one block per token, as long as its letters
  for (const r of [0, 1]) {
    let c = 0;
    for (const tok of state.glue.rows[r]) {
      const n = [...tok].length, zc = World.CELL_Z0 - (c + n / 2) * World.CELL;
      items.push([0, World.ROW_X[r], World.BENCH.h + World.BLOCK.h / 2, zc, World.BLOCK.depth, World.BLOCK.h, n * World.CELL - 0.03, ...Text.rgb(Text.hue(tok), 0.5, 0.55)]);
      c += n;
    }
  }
  const R = World.RESET;
  items.push([0, R.x, R.y + (down("reset") ? -0.02 : 0.02), R.z, 0.36, 0.08, 0.36, ...glow(state.solved.cut ? [0.3, 0.3, 0.3] : [0.82, 0.22, 0.18], "reset")]);
  // the wager table: your chips stacked in each slot, the model's bet as a grey post beside them
  const w = state.wager, Rd = w.rounds[w.r], T = World.TABLE;
  World.SLOT_Z.forEach((z, k) => {
    const id = `slot${k}`;
    items.push([0, World.STACK_X, T.h + 0.004, z, 0.5, 0.008, 0.6, ...glow([0.16, 0.42, 0.28], id)]);
    for (let i = 0; i < w.chips[k]; i++) {
      const col = i % 2 ? [0.95, 0.72, 0.3] : [0.86, 0.3, 0.22];
      items.push([0, World.STACK_X, T.h + 0.02 + i * 0.036, z, 0.18, 0.03, 0.18, ...col]);
    }
    if (w.revealed && Rd) {
      const h = Math.max(0.01, Rd.model[k] * Wg.CHIPS * 0.036);
      items.push([0, World.MODEL_X, T.h + h / 2, z, 0.07, h, 0.07, 0.62, 0.65, 0.7]);
    }
  });
  items.push([0, World.TAKE.x, T.h + (down("take") ? 0.01 : 0.03), World.TAKE.z, 0.32, 0.06, 0.32, ...glow([0.85, 0.6, 0.25], "take")]);
  items.push([0, World.REVEAL.x, T.h + (down("reveal") ? 0.01 : 0.03), World.REVEAL.z, 0.32, 0.06, 0.32, ...glow(w.revealed ? [0.3, 0.7, 0.45] : [0.85, 0.6, 0.25], "reveal")]);
  rows(mod._tangle_items, items);
}
function refreshPoints(t = 0) {
  const pts = [];
  for (const l of World.lights(pressOn()).slice(0, 3)) pts.push([l[0], l[1] - 0.05, l[2], 10, 0.5, 1.0, 0.95, 0.85, 0.9]);
  // the winning slot glows after a reveal
  const w = state.wager, Rd = w.rounds[w.r];
  if (w.revealed && Rd) {
    const z = World.SLOT_Z[Rd.opts.indexOf(Rd.truth)];
    for (let k = 0; k < 18; k++) { const a = 2 * Math.PI * k / 18; pts.push([World.STACK_X + 0.3 * Math.cos(a), World.TABLE.h + 0.03, z + 0.33 * Math.sin(a), 8, 0, 0.5, 1.0, 0.6, 0.9]); }
  }
  // the Press's type head: a spark that runs along under the Page while it writes
  if (pressOn()) {
    const P = World.PAGE, x = P.c[0] - P.w / 2 + 0.3 + ((t * 0.9) % 1) * (P.w - 0.6);
    pts.push([x, P.c[1] - P.h / 2 - 0.18, P.c[2] + 0.12, 9, 0.05, 1.0, 0.8, 0.4, 0.9]);
  }
  rows(mod._tangle_points, pts);
}
function refreshLights() { rows(mod._tangle_lights, World.lights(pressOn())); }

// ------------------------------------------------------------------ aiming and pressing
let focus = null;
function rayHit(o, d, lo, hi) {
  let t0 = 0, t1 = 4;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
    let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}
function targets() {
  const t = [], T = World.TABLE, R = World.RESET;
  if (!state.solved.cut) t.push({id: "reset", lo: [R.x - 0.25, R.y - 0.1, R.z - 0.25], hi: [R.x + 0.25, R.y + 0.12, R.z + 0.25]});
  if (state.wager.rounds[state.wager.r]) {
    World.SLOT_Z.forEach((z, k) => t.push({id: `slot${k}`, lo: [World.STACK_X - 0.28, T.h - 0.02, z - 0.34], hi: [World.MODEL_X + 0.1, T.h + 0.42, z + 0.34]}));
    for (const [id, p] of [["take", World.TAKE], ["reveal", World.REVEAL]]) t.push({id, lo: [p.x - 0.2, T.h - 0.02, p.z - 0.2], hi: [p.x + 0.2, T.h + 0.12, p.z + 0.2]});
  }
  return t;
}
// The bench: where the look ray meets the blocks' top, and which gap (or block) that is.
function aimBench(o, d) {
  if (state.solved.cut || d[1] > -0.05) return null;
  const t = (World.TOP_Y - o[1]) / d[1];
  if (t <= 0 || t > 3.0) return null;
  const x = o[0] + d[0] * t, z = o[2] + d[2] * t;
  const r = World.ROW_X.findIndex((rx) => Math.abs(x - rx) < World.BLOCK.depth / 2 + 0.03);
  if (r < 0) return null;
  const u = (World.CELL_Z0 - z) / World.CELL, row = state.glue.rows[r];
  if (u < -0.3 || u > G.SENTENCES[r].length + 0.3) return null;
  let b = 0, best = null;
  for (let k = 0; k < row.length - 1; k++) {
    b += [...row[k]].length;
    const dist = Math.abs(u - b);
    if (dist < 0.5 && (!best || dist < best.dist)) best = {k, dist};
  }
  if (best) return {id: `g:${r}:${best.k}`, t};
  return {id: "block", t};
}
function aim(dir) {
  const o = [me.x, me.y + Walk.EYE, me.z];
  let best = null;
  for (const tg of targets()) { const h = rayHit(o, dir, tg.lo, tg.hi); if (h != null && h < 3.2 && (!best || h < best.t)) best = {id: tg.id, t: h}; }
  const bench = aimBench(o, dir);
  if (bench && (!best || bench.t < best.t)) best = bench;
  return best;
}
function label(id) {
  if (id.startsWith("g:")) {
    const [, r, k] = id.split(":").map(Number), row = state.glue.rows[r], a = row[k], b = row[k + 1];
    const n = G.countPair(state.glue.rows, a, b);
    return `glue “${a}” + “${b}”  ·  it appears ${n} time${n === 1 ? "" : "s"} on the bench`;
  }
  if (id === "block") return null;
  if (id === "reset") return "sweep the bench and start over with loose letters";
  if (id.startsWith("slot")) {
    const w = state.wager, R = w.rounds[w.r], k = Number(id.slice(4));
    return w.revealed ? `“${R.opts[k]}”: you bet ${w.chips[k]}, the model ${Math.round(R.model[k] * 100)}%` : `put a chip on “${R.opts[k]}”  (${w.chips[k]} on it now)`;
  }
  if (id === "take") return "take back all your chips";
  if (id === "reveal") return state.wager.revealed ? "next sentence" : "reveal the real next word";
  return id;
}
function press(id) {
  pressed = {id, until: performance.now() + 160};
  if (id.startsWith("g:")) { const [, r, k] = id.split(":").map(Number); glueAt(r, k); return; }
  if (id === "block") { say("Aim at the gap between two blocks to glue them.", 3000); return; }
  if (id === "reset") { resetBench(); return; }
  if (id.startsWith("slot")) { chip(Number(id.slice(4))); return; }
  if (id === "take") { takeBack(); return; }
  if (id === "reveal") { reveal(); return; }
}
// Number keys at the table: 1-4 put a chip on a word, 5 takes back, Enter reveals.
function pressNth(n) {
  if (state.room !== "bet" || !state.wager.rounds[state.wager.r]) { if (n) say("Number keys work at the Wager Room's table.", 3000); return; }
  if (Math.hypot(me.x - 16.2, me.z) > 3.2) { say("Walk up to the table first.", 2500); return; }
  if (n >= 1 && n <= 4) press(`slot${n - 1}`);
  else if (n === 5) press("take");
}

// ------------------------------------------------------------------ HUD: captions, objective, cards
const queue = [];
let showing = null, showUntil = 0;
function say(text, ms = 6000, urgent = false) {
  if (showing && showing.text === text) return;
  if (urgent) { queue.length = 0; showing = null; }
  if (queue.some((q) => q.text === text)) return;
  queue.push({text, ms});
}
function captions(now) {
  const el = $("caption");
  if (showing && now < showUntil) return;
  if (showing) { showing = null; el.classList.add("out"); return; }
  if (!queue.length || state.card) return;
  showing = queue.shift(); showUntil = now + showing.ms;
  el.textContent = showing.text; el.hidden = false;
  requestAnimationFrame(() => el.classList.remove("out"));
}
let freshTimer = 0;
function objective(text) {
  const el = $("objective");
  if (el.textContent === text) return;
  el.textContent = text; el.hidden = false; el.classList.add("fresh");
  clearTimeout(freshTimer); freshTimer = setTimeout(() => el.classList.remove("fresh"), 1400);
}
const afterCard = [];
function after(fn) { if (state.card) afterCard.push(fn); else fn(); }
function setCard(name) {
  for (const id of ["title", "menu", "panel"]) $(id).hidden = id !== name;
  state.card = name;
  document.body.classList.toggle("carded", !!name);
  if (name && document.pointerLockElement) document.exitPointerLock();
  if (name) keys.clear();
  holdView(!!name);
}
function holdView(hold) {
  if (!kit || driven) return;
  if (hold) requestAnimationFrame(() => requestAnimationFrame(() => { if (state.card) kit.running = false; }));
  else requestAnimationFrame(() => {
    if (state.card || kit.running) return;
    document.dispatchEvent(new Event("visibilitychange"));
    kit.start();
  });
}
let pendingDebrief = null;
function play() {
  setCard(null);
  if (pendingDebrief) { const d = pendingDebrief; pendingDebrief = null; debrief(d); return; }
  while (afterCard.length) afterCard.shift()();
  Audio.start(); Audio.setMuted(!settings.sound); Audio.room(state.room);
  if (!touchFirst && !driven) lockPointer();
  canvas.focus();
}
function lockPointer() {
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* unsupported */ }
}
function debrief(d) {
  if (state.card) { pendingDebrief = d; return; }
  $("panel-title").textContent = d.title; $("panel-what").textContent = d.what; $("panel-why").textContent = d.why;
  setCard("panel"); $("panel-ok").focus();
}
$("panel-ok").addEventListener("click", play);
$("begin").addEventListener("click", () => { play(); if (!hasProgress) intro(); else welcomeBack(); });
let freshArmed = false;
$("fresh").addEventListener("click", (e) => {
  if (!freshArmed) { freshArmed = true; e.target.textContent = "Sure? This forgets your progress"; return; }
  store.set(SAVE_KEY, "{}"); location.reload();
});
$("resume").addEventListener("click", play);
let restartArmed = false;
$("restart").addEventListener("click", (e) => {
  if (!restartArmed) { restartArmed = true; e.target.textContent = "Sure? This forgets your progress"; e.target.classList.add("danger"); return; }
  store.set(SAVE_KEY, "{}"); location.reload();
});
$("menubtn").addEventListener("click", () => openMenu());
function openMenu() {
  restartArmed = false; $("restart").textContent = "Start over"; $("restart").classList.remove("danger");
  setCard("menu"); $("resume").focus();
}
$("fov").value = settings.fov; $("textsize").value = String(settings.text);
$("fov").addEventListener("input", (e) => { settings.fov = Number(e.target.value); saveSettings(); });
$("textsize").addEventListener("change", (e) => { settings.text = Number(e.target.value); document.documentElement.style.setProperty("--ui", settings.text); saveSettings(); });
$("sens").value = settings.sens; $("invert").checked = settings.invert; $("soundon").checked = settings.sound;
$("sens").addEventListener("input", (e) => { settings.sens = Number(e.target.value); saveSettings(); });
$("invert").addEventListener("change", (e) => { settings.invert = e.target.checked; saveSettings(); });
$("soundon").addEventListener("change", (e) => { settings.sound = e.target.checked; Audio.setMuted(!settings.sound); saveSettings(); });

const KEYS = touchFirst
  ? [["Stick", "walk (push far to run)"], ["Drag", "look around"], ["Use / tap", "use what you're looking at"], ["≡", "this menu"]]
  : [["W A S D", "walk (Shift to run)"], ["Mouse", "look around"], ["← → PgUp PgDn", "turn and look up or down without a mouse"], ["E / click", "use what you're looking at"], ["1–5, Enter", "at the wager table: chips, take back, reveal"], ["Esc", "this menu"]];
$("keys").innerHTML = KEYS.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join("");
$("how").innerHTML = touchFirst
  ? "<b>Walk</b> with the stick · <b>look</b> by dragging · <b>use</b> things with the Use button. Read the plaques: each room fixes one part of the Press."
  : "<b>Walk</b> with W A S D · <b>look</b> with the mouse · <b>use</b> things with E or a click. Esc pauses. Read the plaques: each room fixes one part of the Press.";
if (hasProgress) { $("begin").textContent = "Continue"; $("fresh").hidden = false; }

function intro() {
  objective("Read the plaques by the Page, then take the door on your left: Room 1, the Cutting Room.");
  say("You're the new night scribe at Inkling's writing-house. The Press, in front of you, writes one word at a time onto the Page.", 7000);
  say("Tonight it has stopped mid-sentence. Read the plaque left of the Page, then take the door on your left.", 7000);
}
function nextObjective() {
  if (!state.solved.cut) return "Take the hall's west door (on the left as you face the Page): Room 1, the Cutting Room.";
  if (!state.solved.bet) return "Take the hall's east door (on the right as you face the Page): Room 2, the Wager Room.";
  return "Go back to the Press Hall and watch the Page.";
}
function welcomeBack() { objective(nextObjective()); }

function roomAt(x) { return x < World.HUB.x0 - 1.5 ? "cut" : x > World.HUB.x1 + 1.5 ? "bet" : "hub"; }
function enterRoom(r) {
  Audio.room(r);
  if (r === "hub" && pressOn() && !state.ended) { objective("Watch the Page: the Press is writing again."); say("The Press has started. Watch the Page.", 5000, true); }
  if (state.seenRooms.has(r)) return;
  state.seenRooms.add(r); save();
  if (r === "cut" && !state.solved.cut) {
    say("The Cutting Room. The bench on the far wall holds the stalled text as loose letter blocks: two sentences, 46 pieces.", 7000);
    say("Read the plaque on your right. Then look down at the bench and aim at the gap between two blocks.", 7000);
    objective(`Glue pairs of blocks until the bench has ${G.PAR} pieces or fewer. You have ${G.BUDGET} glues.`);
  }
  if (r === "bet" && !state.solved.bet) {
    say("The Wager Room. The board on the far wall shows a sentence cut off before a word.", 6000);
    say("On the table: four words that might come next. Aim at a word's patch of felt and press Use to put a chip on it.", 7500);
    objective("Place all ten chips on the words you think come next, then press REVEAL (right end of the table).");
  }
}

// ------------------------------------------------------------------ input
const keys = new Set();
addEventListener("keydown", (e) => {
  if (state.card === "panel" && (e.key === "Enter" || e.key === "Escape") && document.activeElement !== $("panel-ok")) { play(); return; }
  if (state.card === "menu" && e.key === "Escape") { play(); return; }
  if (state.card) return;
  keys.add(e.code);
  if (e.code === "KeyE" && !e.repeat) use();
  if (/^(Digit|Numpad)[1-5]$/.test(e.code) && !e.repeat) pressNth(Number(e.code.slice(-1)));
  if ((e.code === "Enter" || e.code === "NumpadEnter") && !e.repeat && state.room === "bet" && Math.hypot(me.x - 16.2, me.z) < 3.2) press("reveal");
  if ((e.code === "PageUp" || e.code === "PageDown") && !e.repeat && kit) {
    kit.cam.pitch = Math.min(Math.max(kit.cam.pitch + (e.code === "PageDown" ? 0.06 : -0.06), -1.2), 1.2);
    camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch};
  }
  if (["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
canvas.addEventListener("click", () => {
  if (touchFirst || state.card) return;
  if (document.pointerLockElement !== canvas) lockPointer();
  else use();
});
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas && !state.card && !driven && !touchFirst) openMenu();
});
let camSeen = null;
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas || !kit || state.card) return;
  const k = 0.0024 * settings.sens;
  kit.cam.yaw += e.movementX * k;
  kit.cam.pitch = Math.min(Math.max(kit.cam.pitch + e.movementY * k * (settings.invert ? -1 : 1), -1.2), 1.2);
  camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch};
});
function settleDrag() {
  if (camSeen) {
    const dy = kit.cam.yaw - camSeen.yaw, dp = kit.cam.pitch - camSeen.pitch;
    if (dy || dp) {
      kit.cam.yaw = camSeen.yaw + dy * settings.sens;
      kit.cam.pitch = Math.min(Math.max(camSeen.pitch + dp * settings.sens * (settings.invert ? -1 : 1), -1.2), 1.2);
    }
  }
  camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch};
}
document.addEventListener("visibilitychange", () => { if (document.hidden && kit) save(); });
addEventListener("pagehide", () => { if (kit) save(); });

let stickInput = {forward: 0, right: 0, run: false}, stickId = null, stickOrigin = null;
const stickEl = $("stick"), knob = $("knob");
stickEl.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stickOrigin = [e.clientX, e.clientY]; stickEl.setPointerCapture(e.pointerId); e.preventDefault(); Audio.start(); });
stickEl.addEventListener("pointermove", (e) => {
  if (e.pointerId !== stickId) return;
  const dx = e.clientX - stickOrigin[0], dy = e.clientY - stickOrigin[1], R = 56;
  stickInput = Walk.stick(dx, dy, R);
  const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
  knob.style.transform = `translate(${Math.cos(a) * m * R}px, ${Math.sin(a) * m * R}px)`;
});
const stickEnd = (e) => { if (e.pointerId !== stickId) return; stickId = null; stickInput = {forward: 0, right: 0, run: false}; knob.style.transform = ""; };
stickEl.addEventListener("pointerup", stickEnd); stickEl.addEventListener("pointercancel", stickEnd);
$("use").addEventListener("click", () => use());
if (touchFirst) document.body.classList.add("touch");

function input(dt) {
  const k = (c) => keys.has(c);
  let forward = (k("KeyW") || k("ArrowUp") ? 1 : 0) - (k("KeyS") || k("ArrowDown") ? 1 : 0);
  let right = (k("KeyD") ? 1 : 0) - (k("KeyA") ? 1 : 0);
  if (k("ArrowLeft") && kit) { kit.cam.yaw -= 1.8 * dt * settings.sens; camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch}; }
  if (k("ArrowRight") && kit) { kit.cam.yaw += 1.8 * dt * settings.sens; camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch}; }
  if ((k("PageUp") || k("PageDown")) && kit) {
    kit.cam.pitch = Math.min(Math.max(kit.cam.pitch + (k("PageDown") ? 1 : -1) * 0.8 * dt * settings.sens, -1.2), 1.2);
    camSeen = {yaw: kit.cam.yaw, pitch: kit.cam.pitch};
  }
  if (stickId != null) { forward = stickInput.forward; right = stickInput.right; }
  return {forward, right, run: k("ShiftLeft") || k("ShiftRight") || stickInput.run};
}
function use() { if (!state.card && focus) press(focus.id); }
function fitFov() {
  const asp = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const need = 2 * Math.atan(Math.tan(MIN_HFOV * Math.PI / 360) / asp) * 180 / Math.PI;
  const f = Math.min(100, Math.max(settings.fov, need));
  if (Math.abs(f - fovNow) > 0.1) { fovNow = f; mod._tangle_view(ambient, fovNow); }
}
function screenRay(nx, ny) {
  const f = Walk.lookDir(me.yaw, me.pitch), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f);
  const th = Math.tan(fovNow * Math.PI / 360), asp = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  return v3.norm(v3.add(f, v3.add(v3.mul(r, nx * th * asp), v3.mul(u, ny * th))));
}

// ------------------------------------------------------------------ frame
let lastT = null, stride = 0, lastSave = 0, lastPointsT = 0;
function tick(t, now) {
  const dt = lastT == null ? 0 : Math.min(0.5, t - lastT); lastT = t;
  settleDrag();
  me.yaw = kit.cam.yaw; me.pitch = kit.cam.pitch;
  fitFov();
  if (!state.card) {
    const before = me, inp = input(dt);
    for (let left = dt; left > 1e-6; left -= 0.05) me = Walk.step(me, inp, Math.min(0.05, left), collide);
    stride += Math.hypot(me.x - before.x, me.z - before.z);
    if (stride > (inp.run ? 1.05 : 0.78)) { stride = 0; Audio.step(state.room); }
    if (t - lastSave > 3) { lastSave = t; save(); }
  }
  kit.cam.tx = me.x; kit.cam.ty = me.y + Walk.EYE; kit.cam.tz = me.z; kit.cam.dist = 1;
  const r = roomAt(me.x);
  if (r !== state.room) { state.room = r; enterRoom(r); }
  if (pressOn() && r === "hub" && !state.card) pageTick(t);
  if (pressOn() && t - lastPointsT > 0.05) { lastPointsT = t; refreshPoints(t); }
  const prev = focus && focus.id;
  focus = (r === "cut" || r === "bet") && !state.card ? aim(Walk.lookDir(me.yaw, me.pitch)) : null;
  if (focus && focus.id === "block") focus = null;
  const sel = focus && focus.id.startsWith("g:") ? focus.id.split(":").map(Number) : null;
  const want = sel ? {r: sel[1], k: sel[2]} : null;
  if (JSON.stringify(want) !== JSON.stringify(gapSel)) { gapSel = want; refreshTape(); }
  $("cross").classList.toggle("active", !!focus);
  $("use").classList.toggle("ready", !!focus);
  const p = $("prompt"), text = focus && label(focus.id);
  if (text) { p.textContent = `${touchFirst ? "Use" : "E"}: ${text}`; p.hidden = false; } else p.hidden = true;
  if ((focus && focus.id) !== prev || (pressed.id && now > pressed.until)) { if (pressed.id && now > pressed.until) pressed.id = null; refreshItems(now); }
  captions(now);
  state.frames++;
}

// ------------------------------------------------------------------ boot
async function boot() {
  mod = await StrataLoader.load({script: "engine/tangle-engine.js", factory: "createTangleEngine", wasm: "engine/tangle-engine.wasm",
    title: "Inkling", poster: "assets/poster.jpg", fallback: {href: "https://get.webgl.org/webgl2/", text: "Check WebGL 2 on this computer"}});
  const name = (() => { try { const g = document.createElement("canvas").getContext("webgl2"); const x = g.getExtension("WEBGL_debug_renderer_info"); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch (e) { return ""; } })();
  const software = /swiftshader|llvmpipe|software/i.test(name);
  mod._tangle_configure(software ? 0 : 1, driven ? 1 : 0);
  kit = StrataKit.create({
    module: mod, canvas,
    camera: {yaw: me.yaw, pitch: me.pitch, dist: 1, tx: me.x, ty: me.y + Walk.EYE, tz: me.z},
    limits: {minPitch: -1.2, maxPitch: 1.2, minDist: 1, maxDist: 1},
    idleOrbit: false, dprCap: software ? 0.75 : 1.5, quality: software ? 0 : undefined,
    frame: tick,
    onKey: (e) => e.key !== "Tab",
    pick: (x, y) => aim(screenRay(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2)),
    idOf: (hit) => hit.id,
    onTap: (hit) => { if (touchFirst && hit && !state.card) press(hit.id); },
    onSlow: () => { kit.dprCap = Math.max(0.5, kit.dprCap * 0.75); ambient = 0.62; mod._tangle_view(ambient, fovNow); },
    onFatal: (code, msg) => StrataLoader.fallback(code, msg),
  });
  ambient = software ? 0.62 : 0.45; fovNow = settings.fov;
  mod._tangle_view(ambient, fovNow);
  buildScene();
  state.room = roomAt(me.x);
  if (driven) { setCard(null); welcomeBack(); } else { setCard("title"); $("begin").focus(); }
  if (!driven) kit.start();
  StrataLoader.done();
  for (const l of document.querySelectorAll(".sk-loader")) if (StrataLoader.state === "done") l.hidden = true;
  // tools/shots.cjs drives the game through this
  window.__inkling = {
    state, G, Wg, get me() { return me; },
    pose(x, z, yaw, pitch = 0) { me = {...me, x, z, y: 0, yaw, pitch}; Object.assign(kit.cam, {yaw, pitch, tx: x, ty: Walk.EYE, tz: z}); camSeen = {yaw, pitch}; },
    press, card: setCard, openMenu, play, debrief,
    reset() { store.set(SAVE_KEY, "{}"); },
  };
}
boot().catch((e) => { console.error(e); StrataLoader.fallback && StrataLoader.fallback("engine", String(e)); });
