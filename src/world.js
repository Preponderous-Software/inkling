// The writing-house: the Press Hall and its first two rooms. Walls, floors, furniture, lights and the
// fixed places the game logic needs. Metres, y up. Pure data + mesh building (no DOM, no engine).
// Yaw: the walker looks along (-cos yaw, -sin yaw); yaw PI/2 faces north (-z), 0 west, PI east.
import {MeshBuilder} from "./kit/geom.js";

export const HUB = {x0: -6, z0: -6, x1: 6, z1: 6, h: 5};
export const CUT = {x0: -20, z0: -6, x1: -9, z1: 6, h: 4.4};
export const BET = {x0: 9, z0: -6, x1: 20, z1: 6, h: 4.8};
export const DOOR = {z0: -1.1, z1: 1.1, h: 2.7};
// Rooms 3 and 4 open off the hall's south wall; you face south (+z) inside them, so left to right
// runs from +x to -x.
export const SDOOR = {x: 3.7, half: 1.1};
export const FURN = {x0: -10, z0: 9, x1: -0.5, z1: 19.5, h: 5.0};
export const STACK = {x0: 0.5, z0: 9, x1: 10, z1: 19.5, h: 5.2};
export function roomAt(x, z) {
  if (z > HUB.z1 + 1.5) return x < 0 ? "furn" : "stack";
  return x < HUB.x0 - 1.5 ? "cut" : x > HUB.x1 + 1.5 ? "bet" : "hub";
}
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

// Room 3, the Furnace: the furnace against the far wall, a console of buttons in front of it.
const FX = (FURN.x0 + FURN.x1) / 2, SX = (STACK.x0 + STACK.x1) / 2;
export const FURNACE = {x0: FX - 1.3, x1: FX + 1.3, z0: FURN.z1 - 1.2, z1: FURN.z1, h: 2.1};
export const FIRE = {x: FX, y: 0.75, z: FURN.z1 - 1.25};
export const CONSOLE = {x0: FX - 1.6, x1: FX + 1.6, z0: FURN.z1 - 2.95, z1: FURN.z1 - 2.35, h: 1.0};
export const FURN_KEYS = ["cooler", "hotter", "bellows", "send", "next"];
export const furnKeyX = (i) => FX + 1.28 - i * 0.64;     // left (+x) to right (-x)
export const FURN_BOARD = {c: [FX, 3.55, FURN.z1 - 0.08], w: 5.8, h: 2.1};
// Room 4, the Stacks: a bookshelf against the far wall, the reading desk in front of it.
export const SHELF = {x0: SX - 3.3, x1: SX + 3.3, z0: STACK.z1 - 0.5, z1: STACK.z1, y: 1.15};
export const shelfX = (i) => SX + 2.6 - i * 1.3;          // book i on the shelf, left to right
export const READ_DESK = {x0: SX - 1.9, x1: SX + 1.9, z0: STACK.z1 - 2.25, z1: STACK.z1 - 1.55, h: 0.95};
export const slotX = (i) => SX + 1.15 - i * 1.15;          // desk slot i, left to right
export const STACK_KEYS = {read: {x: SX - 2.45, z: STACK.z1 - 1.9}, next: {x: SX + 2.45, z: STACK.z1 - 1.9}};
export const STACK_BOARD = {c: [SX, 3.45, STACK.z1 - 0.08], w: 5.8, h: 1.9};

const C = {
  hubWall: [0.55, 0.52, 0.50], hubFloor: [0.27, 0.24, 0.22], hubCeil: [0.70, 0.68, 0.64], trim: [0.18, 0.16, 0.15],
  cutWall: [0.30, 0.36, 0.42], cutFloor: [0.40, 0.37, 0.33], cutCeil: [0.22, 0.26, 0.31],
  betWall: [0.20, 0.30, 0.24], betFloor: [0.30, 0.25, 0.20], betCeil: [0.14, 0.20, 0.16],
  furnWall: [0.42, 0.28, 0.22], furnFloor: [0.24, 0.21, 0.19], furnCeil: [0.20, 0.15, 0.13],
  stackWall: [0.36, 0.30, 0.40], stackFloor: [0.34, 0.27, 0.20], stackCeil: [0.22, 0.19, 0.26],
  iron: [0.16, 0.17, 0.19], brass: [0.72, 0.56, 0.26], wood: [0.42, 0.29, 0.18], felt: [0.10, 0.34, 0.22], paper: [0.92, 0.89, 0.82],
};

// Solid strips along a wall line, broken where the doorways are.
function strips(a0, a1, holes) {
  const out = [];
  let a = a0;
  for (const [h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) { if (h0 > a) out.push([a, h0]); a = h1; }
  if (a < a1) out.push([a, a1]);
  return out;
}

// doors: {n|s|w|e: [[a0, a1], ...]} (spans along the wall)
function wallBoxes(r, doors) {
  const t = 0.3, out = [];
  for (const [key, z0, z1] of [["n", r.z0 - t, r.z0], ["s", r.z1, r.z1 + t]]) {
    for (const [a, b] of strips(r.x0 - t, r.x1 + t, doors[key] || [])) out.push({x0: a, x1: b, z0, z1});
  }
  for (const [key, x0, x1] of [["w", r.x0 - t, r.x0], ["e", r.x1, r.x1 + t]]) {
    for (const [a, b] of strips(r.z0, r.z1, doors[key] || [])) out.push({x0, x1, z0: a, z1: b});
  }
  return out;
}
const SD = (sign) => [sign * SDOOR.x - SDOOR.half, sign * SDOOR.x + SDOOR.half];
const HUB_DOORS = {w: [[DOOR.z0, DOOR.z1]], e: [[DOOR.z0, DOOR.z1]], s: [SD(-1), SD(1)]};

export function collision() {
  const D = [[DOOR.z0, DOOR.z1]];
  const boxes = [
    ...wallBoxes(HUB, HUB_DOORS),
    ...wallBoxes(CUT, {e: D}),
    ...wallBoxes(BET, {w: D}),
    ...wallBoxes(FURN, {n: [SD(-1)]}),
    ...wallBoxes(STACK, {n: [SD(1)]}),
    // the south corridors' side walls
    ...[-1, 1].flatMap((sg) => { const [a, b] = SD(sg); return [{x0: a - 0.3, z0: HUB.z1, x1: a, z1: FURN.z0}, {x0: b, z0: HUB.z1, x1: b + 0.3, z1: FURN.z0}]; }),
    {x0: FURNACE.x0, z0: FURNACE.z0, x1: FURNACE.x1, z1: FURNACE.z1},
    {x0: CONSOLE.x0, z0: CONSOLE.z0, x1: CONSOLE.x1, z1: CONSOLE.z1},
    {x0: SHELF.x0, z0: SHELF.z0, x1: SHELF.x1, z1: SHELF.z1},
    {x0: READ_DESK.x0, z0: READ_DESK.z0, x1: READ_DESK.x1, z1: READ_DESK.z1},
    ...Object.values(STACK_KEYS).map((p) => ({x0: p.x - 0.2, z0: p.z - 0.2, x1: p.x + 0.2, z1: p.z + 0.2})),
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
    ...[-1, 1].flatMap((sg) => { const [a, b] = SD(sg); return [{axis: "z", at: HUB.z1, c0: a, c1: b}, {axis: "z", at: FURN.z0, c0: a, c1: b}]; }),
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
    const col = wall.map((c) => c * shade), holes = doors[key] || [];
    const side = (xa, xb, ya, yb) => q([[xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z]], col);
    for (const [a, b] of strips(r.x0, r.x1, holes)) side(a, b, 0, r.h);
    for (const [a, b] of holes) side(a, b, DOOR.h, r.h);
  }
  for (const [key, x] of [["w", r.x0], ["e", r.x1]]) {
    const col = wall.map((c) => c * 0.96), holes = doors[key] || [];
    const side = (za, zb, ya, yb) => q([[x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za]], col);
    for (const [a, b] of strips(r.z0, r.z1, holes)) side(a, b, 0, r.h);
    for (const [a, b] of holes) side(a, b, DOOR.h, r.h);
  }
  const s = 0.12;  // skirting, broken at the doors
  for (const [key, z0, z1] of [["n", r.z0, r.z0 + 0.03], ["s", r.z1 - 0.03, r.z1]]) {
    for (const [a, b] of strips(r.x0, r.x1, doors[key] || [])) m.box([a, 0, z0], [b, s, z1], C.trim);
  }
  for (const [key, x0, x1] of [["w", r.x0, r.x0 + 0.03], ["e", r.x1 - 0.03, r.x1]]) {
    for (const [a, b] of strips(r.z0, r.z1, doors[key] || [])) m.box([x0, 0, a], [x1, s, b], C.trim);
  }
}

// A corridor running along z (the south rooms), centred on x = xc.
function corridorZ(m, z0, z1, xc, colors) {
  const x0 = xc - SDOOR.half, x1 = xc + SDOOR.half, h = DOOR.h, mid = [xc, h / 2, (z0 + z1) / 2];
  const q = (pts, col) => m.facing(pts, col, mid);
  q([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], colors.floor);
  q([[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], colors.ceil);
  q([[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], colors.wall);
  q([[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], colors.wall);
  for (const z of [z0, z1]) {
    m.box([x0 - 0.12, 0, z - 0.08], [x0 + JAMB, h + 0.12, z + 0.08], C.trim);
    m.box([x1 - JAMB, 0, z - 0.08], [x1 + 0.12, h + 0.12, z + 0.08], C.trim);
    m.box([x0 - 0.12, h - JAMB, z - 0.08], [x1 + 0.12, h + 0.12, z + 0.08], C.trim);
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
  const m = new MeshBuilder(), D = [[DOOR.z0, DOOR.z1]];
  const hub = {wall: C.hubWall, floor: C.hubFloor, ceil: C.hubCeil};
  shell(m, HUB, hub, HUB_DOORS);
  shell(m, CUT, {wall: C.cutWall, floor: C.cutFloor, ceil: C.cutCeil}, {e: D});
  shell(m, BET, {wall: C.betWall, floor: C.betFloor, ceil: C.betCeil}, {w: D});
  shell(m, FURN, {wall: C.furnWall, floor: C.furnFloor, ceil: C.furnCeil}, {n: [SD(-1)]});
  shell(m, STACK, {wall: C.stackWall, floor: C.stackFloor, ceil: C.stackCeil}, {n: [SD(1)]});
  corridorZ(m, HUB.z1, FURN.z0, -SDOOR.x, hub);
  corridorZ(m, HUB.z1, STACK.z0, SDOOR.x, hub);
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
  for (const x of [-1.25, 1.25]) {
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
  // A frame on the far (south) wall of a south room.
  const southFrame = (B, z1) => m.box([B.c[0] - B.w / 2 - 0.1, B.c[1] - B.h / 2 - 0.1, z1 - 0.06], [B.c[0] + B.w / 2 + 0.1, B.c[1] + B.h / 2 + 0.1, z1], C.wood);
  // Room 3: the furnace: an iron body with a firebox opening, a flue up the wall, a brass rim; the console.
  const F = FURNACE, op = {x0: FIRE.x - 0.55, x1: FIRE.x + 0.55, y0: 0.35, y1: 1.15};
  m.box([F.x0, 0, F.z0], [F.x1, op.y0, F.z1], C.iron);
  m.box([F.x0, op.y1, F.z0], [F.x1, F.h, F.z1], C.iron);
  m.box([F.x0, op.y0, F.z0], [op.x0, op.y1, F.z1], C.iron);
  m.box([op.x1, op.y0, F.z0], [F.x1, op.y1, F.z1], C.iron);
  m.box([op.x0, op.y0, F.z0 + 0.5], [op.x1, op.y1, F.z1], [0.08, 0.05, 0.04]);           // the back of the firebox
  m.box([F.x0 - 0.05, F.h, F.z0 - 0.05], [F.x1 + 0.05, F.h + 0.12, F.z1], C.brass);
  m.box([op.x0 - 0.08, op.y1, F.z0 - 0.04], [op.x1 + 0.08, op.y1 + 0.08, F.z0], C.brass);
  // the flue: along the top of the furnace, then up the wall beside the board (clear of it)
  const fx = FURN_BOARD.c[0] + FURN_BOARD.w / 2 + 0.35;
  m.box([F.x1 - 0.4, F.h + 0.12, F.z1 - 0.4], [fx + 0.18, F.h + 0.34, F.z1 - 0.1], C.iron);
  m.box([fx - 0.18, F.h + 0.12, F.z1 - 0.4], [fx + 0.18, FURN.h, F.z1 - 0.04], C.iron);
  const K = CONSOLE;
  m.box([K.x0, 0, K.z0], [K.x1, K.h - 0.05, K.z1], C.iron);
  m.box([K.x0 - 0.04, K.h - 0.05, K.z0 - 0.04], [K.x1 + 0.04, K.h, K.z1 + 0.04], C.wood);
  m.box([K.x0, K.h, K.z1 - 0.08], [K.x1, K.h + 0.32, K.z1], C.iron);                     // behind the labels
  for (let k = 0; k < 3; k++) m.cylinder([FURN.x0 + 0.7, k * 0.42, FURN.z1 - 0.8], 0.22, 0.4, [0.12, 0.11, 0.1], 12);  // coal drums
  southFrame(FURN_BOARD, FURN.z1);
  // Room 4: the bookshelf (two boards and sides), the reading desk with its three slots, two posts.
  const Sh = SHELF;
  m.box([Sh.x0, 0, Sh.z0], [Sh.x0 + 0.08, 2.3, Sh.z1], C.wood);
  m.box([Sh.x1 - 0.08, 0, Sh.z0], [Sh.x1, 2.3, Sh.z1], C.wood);
  for (const y of [0.3, Sh.y - 0.05, 2.25]) m.box([Sh.x0, y - 0.05, Sh.z0], [Sh.x1, y, Sh.z1], C.wood);
  m.box([Sh.x0, 0, Sh.z1 - 0.03], [Sh.x1, 2.3, Sh.z1], [0.25, 0.17, 0.11]);
  for (let k = 0; k < 14; k++) {   // dressing: old books on the bottom shelf
    const x = Sh.x0 + 0.2 + k * 0.45, h = 0.42 + ((k * 37) % 9) * 0.03;
    m.box([x, 0.3, Sh.z0 + 0.08], [x + 0.32, 0.3 + h, Sh.z1 - 0.06], [[0.45, 0.2, 0.15], [0.2, 0.3, 0.45], [0.3, 0.42, 0.25], [0.5, 0.4, 0.2]][k % 4]);
  }
  const Dk = READ_DESK;
  m.box([Dk.x0, Dk.h - 0.06, Dk.z0], [Dk.x1, Dk.h, Dk.z1], C.wood);
  for (const x of [Dk.x0 + 0.1, Dk.x1 - 0.2]) for (const z of [Dk.z0 + 0.1, Dk.z1 - 0.2]) m.box([x, 0, z], [x + 0.1, Dk.h - 0.06, z + 0.1], C.wood);
  for (let i = 0; i < 3; i++) m.box([slotX(i) - 0.42, Dk.h, Dk.z0 + 0.1], [slotX(i) + 0.42, Dk.h + 0.004, Dk.z1 - 0.1], [0.62, 0.52, 0.34]);
  for (const p of Object.values(STACK_KEYS)) m.box([p.x - 0.15, 0, p.z - 0.15], [p.x + 0.15, 1.0, p.z + 0.15], C.iron);
  southFrame(STACK_BOARD, STACK.z1);
  return m;
}

export function lights(pressOn, heat = 0) {
  return [
    [0, 4.4, 0, 14, 1.0, 0.93, 0.84, 0.9],
    [-14.5, 4.0, 0, 13, 0.92, 0.96, 1.0, 0.9],
    [14.5, 4.4, 0, 13, 1.0, 0.92, 0.8, 0.9],
    [0, 3.2, -4.2, 6, 1.0, 0.88, 0.7, pressOn ? 1.1 : 0.45],   // over the Page
    [-17.0, 2.6, 0, 5, 1.0, 0.9, 0.75, 0.8],                  // the bench lamp
    [16.0, 2.6, 0, 5, 1.0, 0.85, 0.65, 0.9],                  // over the table
    [(FURN.x0 + FURN.x1) / 2, 4.5, 13.5, 12, 1.0, 0.9, 0.82, 0.8],
    [(STACK.x0 + STACK.x1) / 2, 4.7, 13.5, 12, 0.95, 0.93, 1.0, 0.85],
    [FIRE.x, 1.0, FURN.z1 - 1.6, 4 + heat * 2, 1.0, 0.55 + 0.2 * Math.min(1, heat / 2.6), 0.25, 0.4 + heat * 0.45],   // the fire
    [(STACK.x0 + STACK.x1) / 2, 2.6, STACK.z1 - 2.6, 5, 1.0, 0.9, 0.75, 0.8],            // the reading lamp
  ];
}
