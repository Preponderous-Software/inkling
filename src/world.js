// The writing-house: the Press Hall and its first two rooms. Walls, floors, furniture, lights and the
// fixed places the game logic needs. Metres, y up. Pure data + mesh building (no DOM, no engine).
// Yaw: the walker looks along (-cos yaw, -sin yaw); yaw PI/2 faces north (-z), 0 west, PI east.
import {MeshBuilder} from "./geom.js";

export const HUB = {x0: -6, z0: -6, x1: 6, z1: 6, h: 5};
export const CUT = {x0: -20, z0: -6, x1: -9, z1: 6, h: 4.4};
export const BET = {x0: 9, z0: -6, x1: 20, z1: 6, h: 4.8};
export const DOOR = {z0: -1.1, z1: 1.1, h: 2.7};
const JAMB = 0.1;

// The Page: the big sheet on the hall's north wall that the Press writes on.
export const PAGE = {c: [0, 2.75, HUB.z0 + 0.03], w: 7.2, h: 2.7};
export const PRESS = {x0: -1.6, x1: 1.6, z0: -4.4, z1: -3.0, h: 1.25};
export const SPAWN = {x: 0, z: 3.6, yaw: Math.PI / 2, pitch: -0.08};

// The Cutting Room's bench, against the west wall; you face west (-x) to use it, so reading left to
// right runs from +z to -z. Two rows of letter blocks, one per sentence; a cell is CELL wide.
export const CELL = 0.3;
export const BENCH = {x0: -19.0, x1: -18.0, z0: -3.75, z1: 3.75, h: 0.95};
export const ROW_X = [-18.72, -18.3];          // the far row (sentence 1), the near row (sentence 2)
export const BLOCK = {depth: 0.32, h: 0.1};
export const TOP_Y = BENCH.h + BLOCK.h;        // the blocks' top faces, where the letters are
export const CELL_Z0 = 3.45;                   // the left edge (as you face the bench) of cell 0
export const cellZ = (i) => CELL_Z0 - (i + 0.5) * CELL;
export const RESET = {x: -18.5, z: -4.25, y: BENCH.h + 0.05};
export const CUT_BOARD = {c: [CUT.x0 + 0.03, 2.65, 0], w: 5.6, h: 1.7};

// The Wager Room's table; you face east (+x), so left to right runs from -z to +z.
export const TABLE = {x0: 16.6, x1: 17.8, z0: -2.9, z1: 2.9, h: 0.95};
export const SLOT_Z = [-1.35, -0.45, 0.45, 1.35];
export const STACK_X = 17.05, MODEL_X = 17.45;
export const TAKE = {x: 17.05, z: -2.45}, REVEAL = {x: 17.05, z: 2.45};
export const BET_BOARD = {c: [BET.x1 - 0.09, 2.7, 0], w: 6.4, h: 2.4};

const C = {
  hubWall: [0.55, 0.52, 0.50], hubFloor: [0.27, 0.24, 0.22], hubCeil: [0.70, 0.68, 0.64], trim: [0.18, 0.16, 0.15],
  cutWall: [0.30, 0.36, 0.42], cutFloor: [0.40, 0.37, 0.33], cutCeil: [0.22, 0.26, 0.31],
  betWall: [0.20, 0.30, 0.24], betFloor: [0.30, 0.25, 0.20], betCeil: [0.14, 0.20, 0.16],
  iron: [0.16, 0.17, 0.19], brass: [0.72, 0.56, 0.26], wood: [0.42, 0.29, 0.18], felt: [0.10, 0.34, 0.22], paper: [0.92, 0.89, 0.82],
};

function wallBoxes(r, doors) {
  const t = 0.3, out = [];
  const side = (x0, x1, z0, z1) => out.push({x0, z0, x1, z1});
  for (const [key, z0, z1] of [["n", r.z0 - t, r.z0], ["s", r.z1, r.z1 + t]]) {
    const d = doors[key];
    if (!d) { side(r.x0 - t, r.x1 + t, z0, z1); continue; }
    side(r.x0 - t, d[0], z0, z1); side(d[1], r.x1 + t, z0, z1);
  }
  for (const [key, x0, x1] of [["w", r.x0 - t, r.x0], ["e", r.x1, r.x1 + t]]) {
    const d = doors[key];
    if (!d) { side(x0, x1, r.z0, r.z1); continue; }
    side(x0, x1, r.z0, d[0]); side(x0, x1, d[1], r.z1);
  }
  return out;
}

export function collision() {
  const D = [DOOR.z0, DOOR.z1];
  const boxes = [
    ...wallBoxes(HUB, {w: D, e: D}),
    ...wallBoxes(CUT, {e: D}),
    ...wallBoxes(BET, {w: D}),
    // the corridors' side walls
    {x0: CUT.x1, z0: DOOR.z0 - 0.3, x1: HUB.x0, z1: DOOR.z0}, {x0: CUT.x1, z0: DOOR.z1, x1: HUB.x0, z1: DOOR.z1 + 0.3},
    {x0: HUB.x1, z0: DOOR.z0 - 0.3, x1: BET.x0, z1: DOOR.z0}, {x0: HUB.x1, z0: DOOR.z1, x1: BET.x0, z1: DOOR.z1 + 0.3},
    {x0: PRESS.x0, z0: PRESS.z0, x1: PRESS.x1, z1: PRESS.z1},
    {x0: BENCH.x0, z0: BENCH.z0, x1: BENCH.x1, z1: BENCH.z1 + 0.0},
    {x0: TABLE.x0, z0: TABLE.z0, x1: TABLE.x1, z1: TABLE.z1},
  ];
  const doors = [
    {axis: "x", at: HUB.x0, c0: DOOR.z0, c1: DOOR.z1}, {axis: "x", at: CUT.x1, c0: DOOR.z0, c1: DOOR.z1},
    {axis: "x", at: HUB.x1, c0: DOOR.z0, c1: DOOR.z1}, {axis: "x", at: BET.x0, c0: DOOR.z0, c1: DOOR.z1},
  ];
  return {boxes, floors: [], doors};
}

function shell(m, r, colors, doors) {
  const {wall, floor, ceil} = colors;
  const mid = [(r.x0 + r.x1) / 2, r.h / 2, (r.z0 + r.z1) / 2];
  const q = (pts, col) => m.facing(pts, col, mid);
  q([[r.x0, 0, r.z1], [r.x1, 0, r.z1], [r.x1, 0, r.z0], [r.x0, 0, r.z0]], floor);
  q([[r.x0, r.h, r.z0], [r.x1, r.h, r.z0], [r.x1, r.h, r.z1], [r.x0, r.h, r.z1]], ceil);
  for (const [key, z, shade] of [["n", r.z0, 1], ["s", r.z1, 0.92]]) {
    const d = doors[key], col = wall.map((c) => c * shade);
    const side = (xa, xb, ya, yb) => q([[xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z]], col);
    if (!d) { side(r.x0, r.x1, 0, r.h); continue; }
    side(r.x0, d[0], 0, r.h); side(d[1], r.x1, 0, r.h); side(d[0], d[1], DOOR.h, r.h);
  }
  for (const [key, x] of [["w", r.x0], ["e", r.x1]]) {
    const d = doors[key], col = wall.map((c) => c * 0.96);
    const side = (za, zb, ya, yb) => q([[x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za]], col);
    if (!d) { side(r.z0, r.z1, 0, r.h); continue; }
    side(r.z0, d[0], 0, r.h); side(d[1], r.z1, 0, r.h); side(d[0], d[1], DOOR.h, r.h);
  }
  const s = 0.12;  // skirting, broken at the side doors
  m.box([r.x0, 0, r.z0], [r.x1, s, r.z0 + 0.03], C.trim);
  m.box([r.x0, 0, r.z1 - 0.03], [r.x1, s, r.z1], C.trim);
  for (const [key, x0, x1] of [["w", r.x0, r.x0 + 0.03], ["e", r.x1 - 0.03, r.x1]]) {
    const d = doors[key];
    if (!d) { m.box([x0, 0, r.z0], [x1, s, r.z1], C.trim); continue; }
    m.box([x0, 0, r.z0], [x1, s, d[0]], C.trim); m.box([x0, 0, d[1]], [x1, s, r.z1], C.trim);
  }
}

function corridor(m, x0, x1, colors) {
  const z0 = DOOR.z0, z1 = DOOR.z1, h = DOOR.h, mid = [(x0 + x1) / 2, h / 2, 0];
  const q = (pts, col) => m.facing(pts, col, mid);
  q([[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], colors.floor);
  q([[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], colors.ceil);
  q([[x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]], colors.wall);
  q([[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], colors.wall);
  for (const x of [x0, x1]) {
    m.box([x - 0.08, 0, z0 - 0.12], [x + 0.08, h + 0.12, z0 + JAMB], C.trim);
    m.box([x - 0.08, 0, z1 - JAMB], [x + 0.08, h + 0.12, z1 + 0.12], C.trim);
    m.box([x - 0.08, h - JAMB, z0 - 0.12], [x + 0.08, h + 0.12, z1 + 0.12], C.trim);
  }
}

export function buildShells() {
  const m = new MeshBuilder(), D = [DOOR.z0, DOOR.z1];
  const hub = {wall: C.hubWall, floor: C.hubFloor, ceil: C.hubCeil};
  shell(m, HUB, hub, {w: D, e: D});
  shell(m, CUT, {wall: C.cutWall, floor: C.cutFloor, ceil: C.cutCeil}, {e: D});
  shell(m, BET, {wall: C.betWall, floor: C.betFloor, ceil: C.betCeil}, {w: D});
  corridor(m, CUT.x1, HUB.x0, hub);
  corridor(m, HUB.x1, BET.x0, hub);
  return m;
}

// Furniture: the Press, the Page's frame, the bench, the table, shelves and type cases for dressing.
export function buildProps() {
  const m = new MeshBuilder(), P = PRESS;
  // The Press: an iron body on legs, two rollers, a paper feed rising to the Page.
  m.box([P.x0, 0.35, P.z0], [P.x1, P.h, P.z1], C.iron);
  for (const x of [P.x0 + 0.1, P.x1 - 0.25]) for (const z of [P.z0 + 0.1, P.z1 - 0.25]) m.box([x, 0, z], [x + 0.15, 0.35, z + 0.15], C.iron);
  m.box([P.x0 - 0.1, P.h, P.z0 + 0.15], [P.x1 + 0.1, P.h + 0.22, P.z0 + 0.45], C.brass);
  m.box([P.x0 - 0.1, P.h, P.z1 - 0.45], [P.x1 + 0.1, P.h + 0.22, P.z1 - 0.15], C.brass);
  m.box([P.x0 + 0.2, P.h + 0.22, P.z0 + 0.05], [P.x1 - 0.2, P.h + 0.25, P.z1 - 0.05], C.paper);
  m.box([-0.9, P.h, HUB.z0 + 0.05], [0.9, P.h + 0.03, P.z0], C.paper);              // the feed to the wall
  m.box([P.x1 - 0.1, P.h + 0.25, P.z1 - 0.3], [P.x1 + 0.35, P.h + 0.32, P.z1 - 0.2], C.brass);  // the handle
  m.box([P.x1 + 0.3, P.h - 0.2, P.z1 - 0.32], [P.x1 + 0.4, P.h + 0.32, P.z1 - 0.18], C.brass);
  // The Page's frame
  const g = PAGE, fx0 = g.c[0] - g.w / 2 - 0.12, fx1 = g.c[0] + g.w / 2 + 0.12, fy0 = g.c[1] - g.h / 2 - 0.12, fy1 = g.c[1] + g.h / 2 + 0.12;
  m.box([fx0, fy0, HUB.z0], [fx1, fy0 + 0.12, HUB.z0 + 0.06], C.wood);
  m.box([fx0, fy1 - 0.12, HUB.z0], [fx1, fy1, HUB.z0 + 0.06], C.wood);
  m.box([fx0, fy0, HUB.z0], [fx0 + 0.12, fy1, HUB.z0 + 0.06], C.wood);
  m.box([fx1 - 0.12, fy0, HUB.z0], [fx1, fy1, HUB.z0 + 0.06], C.wood);
  // Type cases along the hall's south wall (dressing): shallow drawers of type
  for (const x of [-4.6, -1.5, 1.5, 4.6]) {
    m.box([x - 1.2, 0, HUB.z1 - 0.6], [x + 1.2, 1.1, HUB.z1], C.wood);
    for (let k = 0; k < 4; k++) m.box([x - 1.1, 0.15 + k * 0.24, HUB.z1 - 0.62], [x + 1.1, 0.3 + k * 0.24, HUB.z1 - 0.6], [0.32, 0.22, 0.14]);
  }
  // The Cutting Room's bench and its blade rail
  const B = BENCH;
  m.box([B.x0, B.h - 0.06, B.z0], [B.x1, B.h, B.z1], C.wood);
  for (const z of [B.z0 + 0.1, 0, B.z1 - 0.2]) m.box([B.x0 + 0.1, 0, z - 0.05], [B.x1 - 0.1, B.h - 0.06, z + 0.05], C.wood);
  m.box([B.x0 - 0.02, B.h, B.z0], [B.x0 + 0.06, B.h + 0.2, B.z1], C.iron);
  m.box([RESET.x - 0.3, 0, RESET.z - 0.3], [RESET.x + 0.3, RESET.y - 0.05, RESET.z + 0.3], C.iron);
  // Paper rolls stacked in the Cutting Room's corners
  for (const [x, z] of [[-19.4, 5.2], [-19.4, -5.2], [-10, 5.2]]) for (let k = 0; k < 3; k++) m.cylinder([x, k * 0.42, z], 0.2, 0.4, C.paper, 14);
  // The Wager Room's table: felt top, wooden rim
  const T = TABLE;
  m.box([T.x0, T.h - 0.06, T.z0], [T.x1, T.h, T.z1], C.felt);
  m.box([T.x0 - 0.05, T.h - 0.1, T.z0 - 0.05], [T.x1 + 0.05, T.h - 0.06, T.z1 + 0.05], C.wood);
  for (const x of [T.x0 + 0.1, T.x1 - 0.2]) for (const z of [T.z0 + 0.1, T.z1 - 0.2]) m.box([x, 0, z], [x + 0.1, T.h - 0.1, z + 0.1], C.wood);
  // The slot lines on the felt
  for (const z of SLOT_Z) m.box([T.x0 + 0.08, T.h, z - 0.38], [T.x1 - 0.08, T.h + 0.004, z - 0.36], [0.85, 0.8, 0.6]);
  m.box([T.x0 + 0.08, T.h, SLOT_Z[3] + 0.36], [T.x1 - 0.08, T.h + 0.004, SLOT_Z[3] + 0.38], [0.85, 0.8, 0.6]);
  // The board's frame
  const W = BET_BOARD;
  m.box([BET.x1 - 0.06, W.c[1] - W.h / 2 - 0.1, -W.w / 2 - 0.1], [BET.x1, W.c[1] + W.h / 2 + 0.1, W.w / 2 + 0.1], C.wood);
  return m;
}

export function lights(pressOn) {
  return [
    [0, 4.4, 0, 14, 1.0, 0.93, 0.84, 0.9],
    [-14.5, 4.0, 0, 13, 0.92, 0.96, 1.0, 0.9],
    [14.5, 4.4, 0, 13, 1.0, 0.92, 0.8, 0.9],
    [0, 3.2, -4.2, 6, 1.0, 0.88, 0.7, pressOn ? 1.1 : 0.45],   // over the Page
    [-17.0, 2.6, 0, 5, 1.0, 0.9, 0.75, 0.8],                  // the bench lamp
    [16.0, 2.6, 0, 5, 1.0, 0.85, 0.65, 0.9],                  // over the table
  ];
}
