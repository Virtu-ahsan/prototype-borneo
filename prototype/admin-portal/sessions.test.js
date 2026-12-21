// Run: node --test
const test = require("node:test");
const assert = require("node:assert");
const { sampleSessions, inPeriod, filterSessions, sortSessions, toCsv, isoDay } = require("./sessions.js");

const TODAY = "2026-03-03";
const list = sampleSessions(TODAY);
const ids = (sessions) => sessions.map((s) => s.id.replace("sample-", "")).join();

test("sample scores agree with their status and the 80% passing grade", () => {
  assert.deepEqual(list.map((s) => s.score), [null, null, 93, 71, 89, null, 86, null, 96, 64, null, null]);
  assert.ok(list.every((s) => s.score === null || s.status === (s.score >= 80 ? "Lulus" : "Gagal")));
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

test("CSV escapes quotes and stops formulas", () => {
  const [, row] = toCsv([{ ...list[0], note: '=1+1 "x", y' }]).split("\r\n");
  assert.ok(row.endsWith(`"'=1+1 ""x"", y"`), row);
});
