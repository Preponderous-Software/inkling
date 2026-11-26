// Screenshots of fixed poses, driving the game frame by frame (?drive=1), and a scripted play of
// both rooms. node tools/shots.cjs [url] [outdir] [--phone]   (needs playwright + chromium)
const { chromium, devices } = require("playwright");
const path = require("path");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const phone = process.argv.includes("--phone");
const url = args[0] || "http://127.0.0.1:8790/";
const out = args[1] || path.join(__dirname, "..", "shots");
require("fs").mkdirSync(out, { recursive: true });
const P = Math.PI;

// name, [x, z, yaw, pitch], setup
const SHOTS = [
  ["01-hall", [0, 3.6, P / 2, -0.08]],
  ["02-hall-start-plaque", [-3.2, -2.0, P / 2 + 0.55, -0.12]],
  ["03-cut-door", [-4.0, 0, 0, 0.0]],
  ["04-cut-room", [-10.0, 1.5, -0.05, 0.12]],
  ["05-cut-bench", [-17.1, 0.6, 0.05, 0.62]],
  ["06-cut-aim", [-17.2, 2.55, 0.0, 0.48], "aimGap"],
  ["07-cut-glued", [-17.1, 0.6, 0.05, 0.62], "glueSome"],
  ["08-cut-board", [-15.0, 0, 0, -0.08]],
  ["09-cut-solved", [-17.1, 0.6, 0.05, 0.5], "solveCut"],
  ["10-bet-room", [10.0, -1.0, P + 0.1, 0.0]],
  ["11-bet-table", [15.6, 0, P, 0.45], "chips"],
  ["12-bet-board", [14.6, 0, P, -0.05], "chips"],
  ["13-bet-reveal", [15.6, 0, P, 0.3], "revealOne"],
  ["14-bet-board-reveal", [14.6, 0, P, -0.05]],
  ["15-bet-solved", [15.6, 0, P, 0.1], "solveBet"],
  ["16-hall-running", [0, 2.6, P / 2, -0.12], "running"],
  ["17-end-card", [0, 2.6, P / 2, -0.12], "endCard"],
];

(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url + "?drive=1", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__inkling && window.__strataKit, null, { timeout: 120000 });
  await page.evaluate(() => window.__inkling.reset());
  let t = 1;
  const drive = async (n = 3, step = 1 / 30) => { for (let i = 0; i < n; i++) { t += step; await page.evaluate((tt) => window.__strataKit.drive(tt), t); } };
  for (const [name, pose, setup] of SHOTS) {
    const extra = await page.evaluate(({ pose, setup }) => {
      const g = window.__inkling, s = g.state;
      if (s.card && setup !== "endCard") g.card(null);
      g.pose(...pose);
      const commonest = () => { const p = g.G.commonest(s.glue.rows); for (const r of [0, 1]) { const row = s.glue.rows[r]; for (let k = 0; k < row.length - 1; k++) if (row[k] === p[0] && row[k + 1] === p[1]) return `g:${r}:${k}`; } };
      if (setup === "glueSome") { g.press(commonest()); g.press(commonest()); }
      if (setup === "solveCut") { while (!s.solved.cut && s.glue.used < g.G.BUDGET) g.press(commonest()); g.card(null); }
      if (setup === "chips") { [0, 1, 1, 1, 2, 2, 2, 2, 3, 0].forEach((k) => g.press(`slot${k}`)); }
      if (setup === "revealOne") g.press("reveal");
      if (setup === "solveBet") {
        while (!s.solved.bet) {
          const w = s.wager;
          if (w.revealed) { g.press("reveal"); continue; }
          const R = w.rounds[w.r], left = 10 - w.chips.reduce((a, b) => a + b, 0);
          // bet like the model: chips in proportion to its counts
          const want = R.model.map((p) => Math.round(p * 10));
          for (let k = 0; k < 4; k++) for (let i = w.chips[k]; i < want[k]; i++) g.press(`slot${k}`);
          for (let i = w.chips.reduce((a, b) => a + b, 0); i < 10; i++) g.press(`slot${R.model.indexOf(Math.max(...R.model))}`);
          g.press("reveal");
        }
        g.card(null);
      }
      return { room: s.room, solved: s.solved, card: s.card, glue: s.glue.rows.map((r) => r.length), wager: { r: s.wager.r, you: s.wager.you.toFixed(2), model: s.wager.model.toFixed(2) } };
    }, { pose, setup });
    if (setup === "aimGap") await drive(4);
    if (setup === "running") await drive(28, 0.2);
    if (setup === "endCard") { await drive(120, 0.2); await page.waitForTimeout(1800); await drive(2); }
    await drive(3);
    await page.screenshot({ path: path.join(out, name + ".png") });
    const prompt = await page.evaluate(() => (document.getElementById("prompt").hidden ? "" : document.getElementById("prompt").textContent));
    console.log(name, JSON.stringify(extra), prompt ? "prompt: " + prompt : "");
  }
  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
})();
