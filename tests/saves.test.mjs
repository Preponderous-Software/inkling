// Released saves keep loading. Each fixture in tests/fixtures/saves/ is what localStorage held (key ->
// the stored string) after the game itself wrote it: the build on master before src/save.js existed
// (0.1.0), booted in headless Chromium with ?drive=1, walked into rooms through window.__inkling, its
// progress set on window.__inkling.state, and saved by the game's own save() on pagehide.
// v1-complete.json also holds changed settings, stored as src/kit/shell.js stores them. Every one is
// loaded here through src/save.js, the path the game loads with, and must come back with its progress.
//
// Contract (src/save.js): released fixtures never change. A new save format bumps SAVE_VERSION, adds a
// migration on load and a v<SAVE_VERSION>-<name>.json fixture, listed below by its file name.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {SAVE_VERSION, SAVE_KEY, SETTINGS_KEY, SETTINGS_DEFAULTS, parseRecord, loadSettings, restoreProgress, restorePose, saveRecord} from "../src/save.js";

const FIXTURES = [
  "v1-early.json",
  "v1-complete.json",
];
const DIR = new URL("./fixtures/saves/", import.meta.url);

function fixture(name) {
  const data = JSON.parse(readFileSync(new URL(name, DIR), "utf8"));
  for (const [k, v] of Object.entries(data)) assert.equal(typeof v, "string", `${name}: ${k} must hold the stored string`);
  return data;
}
// what the game does at boot: store.get(key) is localStorage.getItem(key), null when absent
function boot(name) {
  const data = fixture(name);
  const get = (k) => (k in data ? data[k] : null);
  const saved = parseRecord(get(SAVE_KEY));
  return {data, saved, progress: restoreProgress(saved), pose: restorePose(saved), settings: loadSettings(get(SETTINGS_KEY))};
}

test("every fixture is listed, and every listed fixture exists", () => {
  assert.deepEqual(readdirSync(DIR).sort(), [...FIXTURES].sort());
});

test("there is a fixture for every save format up to SAVE_VERSION", () => {
  assert.equal(SAVE_VERSION, 1);
  for (let v = 1; v <= SAVE_VERSION; v++) assert.ok(FIXTURES.some((f) => f.startsWith(`v${v}-`)), `no fixture for format ${v}`);
  for (const f of FIXTURES) assert.match(f, /^v\d+-[a-z0-9-]+\.json$/);
});

test("v1-early.json: the Cutting Room fixed, nothing else", () => {
  const {progress, pose, settings} = boot("v1-early.json");
  assert.deepEqual(progress.solved, {cut: true, bet: false, furn: false, stack: false});
  assert.equal(progress.ended, false);
  assert.deepEqual([...progress.seenRooms], ["cut"]);
  assert.deepEqual(pose, {x: -10, z: 1.5, yaw: -0.05, pitch: 0.12});
  assert.deepEqual(settings, SETTINGS_DEFAULTS);  // settings never touched: none stored
});

test("v1-complete.json: all four rooms, the ending and changed settings", () => {
  const {progress, pose, settings} = boot("v1-complete.json");
  assert.deepEqual(progress.solved, {cut: true, bet: true, furn: true, stack: true});
  assert.equal(progress.ended, true);
  assert.deepEqual([...progress.seenRooms].sort(), ["bet", "cut", "furn", "hub", "stack"]);
  assert.deepEqual(pose, {x: 0, z: 2.5, yaw: -1.5708, pitch: 0.1});
  assert.deepEqual(settings, {sens: 1.4, invert: true, sound: false, fov: 74, text: 1.2});
});

test("loading a fixture and saving straight away writes back the same string", () => {
  for (const name of FIXTURES) {
    const {data, progress, pose} = boot(name);
    assert.equal(saveRecord(progress, pose), data[SAVE_KEY], name);
  }
});

test("an ending saved before all four rooms were fixed does not count", () => {
  const progress = restoreProgress(parseRecord('{"solved":{"cut":true,"bet":true},"ended":true}'));
  assert.equal(progress.ended, false);
  assert.deepEqual(progress.solved, {cut: true, bet: true, furn: false, stack: false});
});

test("a missing or broken record reads as a new game with the default settings", () => {
  for (const raw of [null, "", "{", "not json"]) {
    assert.deepEqual(parseRecord(raw), {});
    assert.deepEqual(restoreProgress(parseRecord(raw)).solved, {cut: false, bet: false, furn: false, stack: false});
    assert.equal(restorePose(parseRecord(raw)), null);
    assert.deepEqual(loadSettings(raw), SETTINGS_DEFAULTS);
  }
});
