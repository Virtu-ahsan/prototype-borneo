// Run: node --test
const test = require("node:test");
const assert = require("node:assert");
// A small localStorage for the update and delete tests
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), clear: () => store.clear() };
const { sampleSessions, inPeriod, filterSessions, sortSessions, toCsv, isoDay, loadSessions, updatePendingSession, deletePendingSession } = require("./sessions.js");

const TODAY = "2026-03-03";
const list = sampleSessions(TODAY);
const ids = (sessions) => sessions.map((s) => s.id.replace("sample-", "")).join();

test("sample scores agree with their status and the 80% passing grade", () => {
  assert.deepEqual(list.map((s) => s.score), [null, null, 93, 71, 89, null, 86, null, 96, 64, null, null, 75]);
  assert.ok(list.every((s) => s.score === null || s.status === (s.score >= 80 ? "Lulus" : "Gagal")));
});

test("Change Shift samples have a setup, and the finished one has a score from its answers", () => {
  const [pending, finished] = list.filter((s) => s.setup.moduleId === "HotSeatChangeShift");
  assert.equal(pending.setup.acts.flatMap((a) => a.findings).length, 8);
  assert.equal(pending.answers, undefined);
  assert.deepEqual([finished.status, finished.score, finished.duration], ["Gagal", 75, "00:21:30"]);
});

test("isoDay uses local time", () => assert.equal(isoDay(new Date(2026, 0, 5, 0, 30)), "2026-01-05"));

test("periods count back from today, also over a month end", () => {
  assert.equal(ids(inPeriod(list, "today", TODAY)), "1,2");
  assert.equal(ids(inPeriod(list, "week", TODAY)), "1,2,3,4,5,6,7");
  assert.equal(ids(inPeriod(list, "month", TODAY)), "1,2,3,4");
  assert.equal(inPeriod(list, "all", TODAY).length, list.length);
  assert.equal(inPeriod([{ ...list[0], date: "2026-03-04T08:00" }], "week", TODAY).length, 0);
});

test("filters combine, and an empty filter keeps all", () => {
  assert.equal(filterSessions(list, {}).length, list.length);
  assert.equal(ids(filterSessions(list, { search: " ANDI " })), "1,5,11");
  assert.equal(ids(filterSessions(list, { search: "100000003" })), "3,8");
  assert.equal(ids(filterSessions(list, { type: "Guest", module: "RCI" })), "12");
  assert.equal(ids(filterSessions(list, { status: "expired" })), "6,8,11,12");
  assert.equal(ids(filterSessions(list, { day: "2026-03-02", instructor: "Hendra Gunawan" })), "3");
});

test("sort does not change the input, and no score counts as the lowest score", () => {
  const before = ids(list);
  assert.equal(ids(sortSessions(list, "date", -1)), before);
  assert.equal(sortSessions(list, "score", -1)[0].score, 96);
  assert.equal(sortSessions(list, "score", 1)[0].score, null);
  assert.equal(sortSessions(list, "module", 1)[0].setup.moduleId, "P5M");
  assert.equal(ids(list), before);
});

test("update and delete change only Pending sessions", () => {
  localStorage.clear();
  const all = loadSessions();
  const pending = all.find((s) => s.status === "Pending");
  const finished = all.find((s) => s.status === "Lulus");
  assert.equal(updatePendingSession(pending.id, { weather: "Fog", status: "Lulus", id: "other" }), true);
  const updated = loadSessions().find((s) => s.id === pending.id);
  assert.equal(updated.weather, "Fog");
  assert.equal(updated.status, "Pending", "status and id do not change");
  assert.equal(updated.createdAt, pending.createdAt);
  assert.match(updated.updatedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  assert.equal(updatePendingSession(finished.id, { weather: "Fog" }), false);
  assert.equal(loadSessions().find((s) => s.id === finished.id).weather, finished.weather);
  assert.equal(deletePendingSession(finished.id), false);
  assert.equal(deletePendingSession(pending.id), true);
  assert.equal(loadSessions().length, all.length - 1);
  assert.equal(deletePendingSession(pending.id), false, "a deleted session cannot be deleted again");
  assert.equal(updatePendingSession(pending.id, { weather: "Clear" }), false, "or changed");
});

test("CSV escapes quotes and stops formulas", () => {
  const [, row] = toCsv([{ ...list[0], note: '=1+1 "x", y' }]).split("\r\n");
  assert.ok(row.endsWith(`"'=1+1 ""x"", y"`), row);
});
