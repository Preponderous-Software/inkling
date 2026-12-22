// Plaques, the Page, the bench's letter blocks and the wager boards, drawn on a canvas and handed to
// the engine as RGBA textures. Each function takes plain data and returns {w, h, rgba}.
export const INK = "#1d1f24", PAPER = "#efe9dd", AMBER = "#d9822b", GREEN = "#2f8f4e";
const SERIF = 'Georgia, "Times New Roman", serif', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

// A token's colour: the same for the same text everywhere (texture and 3D block).
export function hue(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return Math.round(h * 137.508) % 360; }
export function rgb(h, s = 0.55, l = 0.72) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;

function canvas(doc, W, H) {
  const c = doc.createElement("canvas"); c.width = W; c.height = H;
  return [c, c.getContext("2d")];
}
const done = (g, W, H) => ({w: W, h: H, rgba: g.getImageData(0, 0, W, H).data});

function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const t = line ? line + " " + word : word;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

// A plaque: {kicker?, title, body, w, h (metres), dark?}. Shrinks its type until everything fits.
export function plaque(doc, spec) {
  const W = Math.round(Math.min(1600, Math.max(760, spec.w * 230))), H = Math.round(W * spec.h / spec.w);
  const [, g] = canvas(doc, W, H);
  const bg = spec.dark ? "#1a1c20" : PAPER, fg = spec.dark ? "#ece6da" : INK, pad = W * 0.07;
  const layout = (k) => {
    const ops = []; let y = pad;
    if (spec.kicker) { ops.push(["kicker", spec.kicker.toUpperCase(), y + W * 0.03 * k]); y += W * 0.06 * k; }
    if (spec.title) {
      const size = W * (spec.titleSize || 0.075) * k;
      g.font = `700 ${Math.round(size)}px ${SERIF}`;
      for (const l of wrap(g, spec.title, W - 2 * pad)) { y += size * 1.05; ops.push(["title", l, y, size]); }
      y += W * 0.035 * k;
    }
    if (spec.body) {
      const size = W * (spec.bodySize || 0.04) * k;
      g.font = `400 ${Math.round(size)}px ${SERIF}`;
      for (const l of wrap(g, spec.body, W - 2 * pad)) { y += size * 1.42; ops.push(["body", l, y, size]); }
    }
    return {ops, bottom: y};
  };
  let k = 1, lay = layout(k);
  while (lay.bottom > H - pad * 0.8 && k > 0.4) { k *= 0.94; lay = layout(k); }
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = spec.dark ? "#c9a24f" : INK; g.lineWidth = W * 0.006; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  for (const [kind, text, y, size] of lay.ops) {
    if (kind === "kicker") { g.fillStyle = spec.dark ? "#c9a24f" : "#7a5a2a"; g.font = `600 ${Math.round(W * 0.032 * k)}px ${MONO}`; }
    else { g.fillStyle = fg; g.font = `${kind === "title" ? 700 : 400} ${Math.round(size)}px ${SERIF}`; }
    g.fillText(text, pad, y);
  }
  return done(g, W, H);
}

// Chips in a row, wrapping; returns the y after the last line.
function chips(g, list, x0, y0, maxX, size, opts = {}) {
  g.font = `600 ${size}px ${MONO}`;
  let x = x0, y = y0;
  const padX = size * 0.28, hgt = size * 1.45, gap = size * 0.2;
  for (const t of list) {
    const label = t.text, w = g.measureText(label).width + 2 * padX;
    if (x + w > maxX && x > x0) { x = x0; y += hgt + gap * 1.6; }
    g.fillStyle = t.cursor ? "transparent" : css(rgb(hue(t.key || label), 0.55, t.dim ? 0.82 : 0.74));
    if (!t.cursor) { g.beginPath(); g.roundRect(x, y, w, hgt, size * 0.18); g.fill(); }
    if (t.cursor) { g.strokeStyle = AMBER; g.lineWidth = size * 0.08; g.setLineDash([size * 0.2, size * 0.14]); g.strokeRect(x, y, w, hgt); g.setLineDash([]); }
    g.fillStyle = t.cursor ? AMBER : INK;
    g.fillText(label, x + padX, y + hgt * 0.72);
    x += w + gap;
  }
  return y + hgt;
}

// The Page in the hall: what the Press has written, and a line on how it's doing.
export function page(doc, {status, lines, good}) {
  const W = 1700, H = Math.round(W * 2.7 / 7.2);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#f3eee2"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#c9bfa9"; g.lineWidth = 3;
  for (let y = 150; y < H - 40; y += 74) { g.beginPath(); g.moveTo(60, y + 52); g.lineTo(W - 60, y + 52); g.stroke(); }
  g.fillStyle = "#7a5a2a"; g.font = `600 34px ${MONO}`; g.fillText("THE PAGE", 60, 74);
  g.fillStyle = good ? GREEN : "#a3402b"; g.font = `700 44px ${SERIF}`; g.fillText(status, 290, 76);
  let y = 118;
  for (const line of lines) y = chips(g, line, 60, y, W - 60, 62) + 30;
  return done(g, W, H);
}

// One row of letter blocks, seen from above: a token's cells share one coloured block.
export function tapeRow(doc, {row, cells, sel}) {  // sel: the gap after token sel
  const CW = 96, W = CW * cells, H = Math.round(CW * 0.32 / 0.3);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#4a3422"; g.fillRect(0, 0, W, H);
  let c = 0;
  row.forEach((tok, i) => {
    const n = [...tok].length, x = c * CW + 5, w = n * CW - 10;
    const inPair = sel != null && (i === sel || i === sel + 1);
    g.fillStyle = css(rgb(hue(tok), 0.55, 0.74));
    g.beginPath(); g.roundRect(x, 6, w, H - 12, 12); g.fill();
    if (inPair) { g.strokeStyle = AMBER; g.lineWidth = 9; g.stroke(); }
    g.fillStyle = INK; g.font = `700 ${Math.round(CW * 0.62)}px ${MONO}`; g.textAlign = "center";
    [...tok].forEach((ch, k) => g.fillText(ch, (c + k + 0.5) * CW, H * 0.7));
    c += n;
  });
  if (sel != null) {  // the gap you're aiming at
    let b = 0; for (let i = 0; i <= sel; i++) b += [...row[i]].length;
    g.fillStyle = AMBER; g.fillRect(b * CW - 6, 0, 12, H);
  }
  g.textAlign = "left";
  return done(g, W, H);
}

// The Cutting Room's board: the count, the glue left, the target, the tokens you made (or, on a bench
// restored from a save, the ones the standard method makes).
export function cutBoard(doc, {tokens, left, target, made, restored, message, good}) {
  const W = 1500, H = Math.round(W * 1.7 / 5.6);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#1c2128"; g.fillRect(0, 0, W, H);
  const stat = (x, label, value, col) => {
    g.fillStyle = "#9fb0c2"; g.font = `600 24px ${MONO}`; g.fillText(label, x, 56);
    g.fillStyle = col; g.font = `700 92px ${SERIF}`; g.fillText(String(value), x, 150);
  };
  stat(50, "PIECES ON THE BENCH", tokens, tokens <= target ? "#7fd99a" : "#f1ece2");
  stat(560, "GLUE LEFT", left, "#f1ece2");
  stat(900, "TARGET", `${target} or fewer`, "#f2b35a");
  g.fillStyle = "#9fb0c2"; g.font = `600 24px ${MONO}`; g.fillText(restored ? "NEW TOKENS THE STANDARD METHOD GLUES" : "NEW TOKENS YOU GLUED", 50, 228);
  if (made.length) chips(g, made.map((t) => ({text: t})), 50, 248, W - 50, 32);
  else { g.fillStyle = "#6f7d8c"; g.font = `italic 30px ${SERIF}`; g.fillText("none yet", 50, 286); }
  if (message) { g.fillStyle = good ? "#7fd99a" : "#f2b35a"; g.font = `700 32px ${SERIF}`; for (const [i, l] of wrap(g, message, W - 100).entries()) g.fillText(l, 50, H - 60 + i * 38 - (wrap(g, message, W - 100).length - 1) * 38); }
  return done(g, W, H);
}

// The Wager Room's board: the sentence so far, the round, the results.
export function betBoard(doc, {ctx, round, rounds, left, result, totals, message, good}) {
  const W = 1600, H = Math.round(W * 2.4 / 6.4);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#13231a"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#9fc2a8"; g.font = `600 26px ${MONO}`;
  g.fillText(round < rounds ? `ROUND ${round + 1} OF ${rounds}  ·  WHAT COMES NEXT?` : "ALL ROUNDS PLAYED", 50, 60);
  if (ctx) chips(g, [...ctx.map((w) => ({text: w})), {text: result ? result.truth : " ? ", cursor: !result, key: result && result.truth}], 50, 90, W - 50, 52);
  g.fillStyle = "#e9efe9"; g.font = `400 34px ${SERIF}`;
  if (result) {
    g.fillText(`It was “${result.truth}”. You put ${result.chips} chips on it.`, 50, 300);
    g.fillText(`Your surprise: ${result.you.toFixed(1)} bits.  The model's: ${result.model.toFixed(1)} bits.`, 50, 350);
  } else if (ctx) g.fillText(`${left} chips left to place. Put more on the words you think are likelier.`, 50, 320);
  g.fillStyle = "#9fc2a8"; g.font = `600 26px ${MONO}`;
  g.fillText(`TOTAL SURPRISE SO FAR   YOU ${totals.you.toFixed(1)} BITS   ·   MODEL ${totals.model.toFixed(1)} BITS   (LOWER IS BETTER)`, 50, H - 110);
  if (message) { g.fillStyle = good ? "#7fd99a" : "#f2b35a"; g.font = `700 32px ${SERIF}`; g.fillText(message, 50, H - 50); }
  return done(g, W, H);
}

// The word labels standing along the table's far edge, with TAKE BACK and REVEAL at the ends.
// zs: the label centres along the strip, 0 at its left end; width in metres.
export function strip(doc, labels, width, height = 0.24) {
  const W = 2000, H = Math.round(W * height / width), [, g] = canvas(doc, W, H);
  g.fillStyle = "#1d1f24"; g.fillRect(0, 0, W, H);
  g.textAlign = "center";
  for (const {text, at, color} of labels) {
    const size = Math.min(H * 0.6, 600 / Math.max(4, text.length));
    g.font = `700 ${Math.round(size)}px ${MONO}`; g.fillStyle = color || "#f1ece2";
    g.fillText(text, at / width * W, H * 0.68);
  }
  return done(g, W, H);
}

// The Furnace's board: the job, the temperature, the model's bets as bars, the three draws.
export function furnBoard(doc, {job, jobN, jobs, temp, bars, draws, message, good}) {
  const W = 1600, H = Math.round(W * 2.1 / 5.8);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#24170f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#e7b98a"; g.font = `600 24px ${MONO}`; g.fillText(`JOB ${jobN + 1} OF ${jobs}  ·  ${job.title.toUpperCase()}`, 50, 54);
  g.fillStyle = "#f3e7d8"; g.font = `400 32px ${SERIF}`; g.fillText(job.ask, 50, 100);
  // the dial reading
  g.fillStyle = "#e7b98a"; g.font = `600 24px ${MONO}`; g.fillText("TEMPERATURE", 50, 160);
  const heat = Math.min(1, temp / 2.6);
  g.fillStyle = `rgb(${Math.round(150 + 105 * heat)},${Math.round(120 - 40 * heat)},${Math.round(60 - 30 * heat)})`;
  g.font = `700 104px ${SERIF}`; g.fillText(temp.toFixed(1), 50, 262);
  // the bets for the next word after the prompt
  g.fillStyle = "#e7b98a"; g.font = `600 24px ${MONO}`; g.fillText(`ITS BETS FOR THE WORD AFTER “${job.prompt.toUpperCase()}”`, 330, 160);
  const rows = [...bars.top, {w: "anything else", p: bars.rest, rest: true}];
  rows.forEach((r, i) => {
    const y = 178 + i * 31, bw = Math.max(2, r.p * 520);
    g.fillStyle = r.rest ? "#6e5646" : "#e08a3c"; g.fillRect(560, y, bw, 22);
    g.fillStyle = r.rest ? "#bfa58f" : "#f3e7d8"; g.font = `600 22px ${MONO}`; g.textAlign = "right"; g.fillText(r.w, 545, y + 19);
    g.textAlign = "left"; g.fillText(`${Math.round(r.p * 100)}%`, 570 + bw, y + 19);
  });
  // the draws
  g.fillStyle = "#e7b98a"; g.font = `600 24px ${MONO}`; g.fillText("THREE DRAWS AT THIS TEMPERATURE", 1150, 160);
  g.font = `400 26px ${SERIF}`;
  if (!draws) { g.fillStyle = "#9c8573"; g.font = `italic 28px ${SERIF}`; g.fillText("Pump the bellows to draw.", 1150, 205); }
  else {
    let y = 200;
    for (const line of draws) {
      g.fillStyle = "#f3e7d8";
      for (const l of wrap(g, line.join(" ").replace(/ \./g, "."), 400)) { g.fillText(l, 1150, y); y += 30; }
      y += 12;
    }
  }
  if (message) { g.fillStyle = good ? "#7fd99a" : "#f2b35a"; g.font = `700 30px ${SERIF}`; const ls = wrap(g, message, W - 100); ls.forEach((l, i) => g.fillText(l, 50, H - 40 - (ls.length - 1 - i) * 36)); }
  return done(g, W, H);
}

// The Stacks' board: the three questions, the Press's answers, and whether each came from its reading.
export function stackBoard(doc, {orderN, orders, desk, answers, trap, message, good, questions}) {
  const W = 1600, H = Math.round(W * 1.9 / 5.8);
  const [, g] = canvas(doc, W, H);
  g.fillStyle = "#1d1726"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#c3b2dc"; g.font = `600 24px ${MONO}`;
  g.fillText(`ORDER ${orderN + 1} OF ${orders}  ·  ON THE READING DESK: ${desk.length ? desk.map((b) => b.toUpperCase()).join(", ") : "NOTHING"}`, 50, 54);
  const list = answers ? [...answers, ...(trap ? [trap] : [])] : (questions || []).map((q) => ({question: q}));
  list.forEach((a, i) => {
    const y = 110 + i * 74;
    g.fillStyle = "#f1ece2"; g.font = `700 34px ${MONO}`; g.fillText(a.question + " …", 50, y + 6);
    if (!a.words) { g.fillStyle = "#8a7d9c"; g.font = `italic 30px ${SERIF}`; g.fillText(i ? "" : "Stock the desk, then pull READ: the Press answers from what it read.", 620, y + 6); return; }
    g.fillStyle = a.read ? "#7fd99a" : "#f08070"; g.font = `400 32px ${SERIF}`;
    g.fillText(a.words.join(" ").replace(/ \./g, "."), 620, y + 6);
    g.font = `600 19px ${MONO}`; g.fillText(a.read ? "FROM ITS READING" : "A GUESS: IT NEVER READ THIS", 620, y + 34);
  });
  if (message) { g.fillStyle = good ? "#7fd99a" : "#f2b35a"; g.font = `700 30px ${SERIF}`; const ls = wrap(g, message, W - 100); ls.forEach((l, i) => g.fillText(l, 50, H - 36 - (ls.length - 1 - i) * 36)); }
  return done(g, W, H);
}

export const PLAQUES = {
  start: {kicker: "Start here", title: "How a language model writes", w: 1.95, h: 2.25, bodySize: 0.047,
    body: "A large language model (the kind behind ChatGPT or Claude) does one thing over and over: it looks at the text so far and guesses the next small piece. Then it adds that piece and guesses again.\nInkling's Press works the same way, and tonight it has stopped. Fix its four rooms one at a time, starting on your left."},
  log: {kicker: "Repair log", title: "Tonight's jobs", w: 1.95, h: 2.25, bodySize: 0.05},
  next: {kicker: "Coming in a later build", title: "More rooms", w: 3.0, h: 1.5, bodySize: 0.042,
    body: "The Gallery: which earlier words it pays attention to (attention).  The Polishing Room: how a text predictor becomes a helpful assistant (fine-tuning)."},
  door1: {kicker: "Room 1", title: "The Cutting Room", w: 1.5, h: 1.05, body: "What the model reads: tokens."},
  door2: {kicker: "Room 2", title: "The Wager Room", w: 1.5, h: 1.05, body: "What the model does: bets on the next word."},
  door3: {kicker: "Room 3", title: "The Furnace", w: 1.5, h: 1.05, body: "How it picks a word: temperature."},
  door4: {kicker: "Room 4", title: "The Stacks", w: 1.5, h: 1.05, body: "Where its words come from: what it read."},
  furn: {kicker: "Room 3 · The Furnace", title: "How hot to write", w: 2.4, h: 1.75, bodySize: 0.041,
    body: "The Press has its bets. Now it has to pick one word. The furnace's heat (temperature) decides how: cold, it always takes its favourite; hot, it gives rare words a chance.\nTurn the heat with COOLER and HOTTER, pump the BELLOWS to see three draws, then SEND the setting that suits the job."},
  stack: {kicker: "Room 4 · The Stacks", title: "It only knows what it read", w: 2.4, h: 1.75, bodySize: 0.041,
    body: "Every word the Press writes comes from its reading. The reading desk holds three books.\nAim at a book on the shelf and press Use to put it on the desk (or take one off), then pull READ. Make it answer all three questions from its reading, not by guessing."},
  cut: {kicker: "Room 1 · The Cutting Room", title: "Letters are too small", w: 2.4, h: 1.75, bodySize: 0.042,
    body: "The Press can't set loose letters: there are too many. It needs bigger pieces that turn up often, called tokens.\nAim at the gap between two blocks on the bench and press Use to glue that pair. It glues everywhere the pair appears. You have 6 glues; get the bench down to the target."},
  bet: {kicker: "Room 2 · The Wager Room", title: "You are the model", w: 2.4, h: 1.75, bodySize: 0.042,
    body: "The board shows a sentence from the Press's reading, cut off before a word. Four words could come next.\nSpread your 10 chips over them: more chips on the likelier words. Then press REVEAL. The fewer chips you left off the real word, the less surprised you were."},
};

export function logPlaque(solved) {
  const mark = (b) => (b ? "✓" : "○");
  const all = solved.cut && solved.bet && solved.furn && solved.stack;
  return {...PLAQUES.log, body: `${mark(solved.cut)}  Room 1: cut the type into tokens\n${mark(solved.bet)}  Room 2: teach it to bet on the next word\n${mark(solved.furn)}  Room 3: set the furnace\n${mark(solved.stack)}  Room 4: stock its reading\n${all ? "✓  The Press is running. Watch the Page." : "○  Start the Press"}`};
}
