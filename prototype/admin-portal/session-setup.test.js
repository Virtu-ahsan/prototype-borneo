// Run: node --test
const test = require("node:test");
const assert = require("node:assert");
const { P5M, CHANGE_SHIFT, MODELS, itemId, itemLabel, buildSetup, scoreSession, maxFaults, minRandomFaults, randomFaults } = require("./session-setup.js");

test("P5M has 28 items and at most 22 faults", () => {
  assert.equal(P5M.acts.flatMap((a) => a.items).length, 28);
  assert.equal(P5M.acts.reduce((n, a) => n + (a.maxFaults ?? a.items.length), 0), 22);
});

test("setup lists only Not-good items, with the issue of that operator", () => {
  assert.deepEqual(buildSetup(P5M, new Set(["P5M-OA-02", "P5M-KL-03"])), {
    moduleId: "P5M",
    acts: [
      { actId: "P5M-OA", findings: [{ id: "P5M-OA-02", issueId: "P5M-OA-ROKOK" }] },
      { actId: "P5M-KL", findings: [{ id: "P5M-KL-03", issueId: "P5M-KL-HELM" }] },
    ],
  });
  assert.deepEqual(buildSetup(P5M, new Set()).acts, []);
});

test("score follows the example in p5m-scoring-rules.md", () => {
  const faults = ["P5M-OA-02", "P5M-OA-05", "P5M-KL-03", "P5M-KL-06", "P5M-FW-04"];
  const setup = buildSetup(P5M, new Set(faults));
  const answers = { "P5M-OA-02": "NotGood", "P5M-OA-05": "NotGood", "P5M-KL-03": "NotGood", "P5M-KL-06": "NotGood", "P5M-FW-04": "Good", "P5M-OA-01": "NotGood" };
  const result = scoreSession(P5M, { setup, answers });
  assert.deepEqual([result.points, result.total, result.found, result.faults], [26, 28, 4, 5]);
  // A GL who rates nobody gets a point for each Good operator, but finds no fault.
  const nobody = scoreSession(P5M, { setup, answers: {} });
  assert.deepEqual([nobody.points, nobody.found], [23, 0]);
  // Before the session there is no answer and no point.
  const pending = scoreSession(P5M, { setup });
  assert.deepEqual([pending.points, pending.found, pending.acts[0].items[0].answer], [0, 0, null]);
});

test("random Not-good: exact count, at least 1 in each act, and Observasi final has 1 at most", () => {
  assert.equal(maxFaults(P5M), 22);
  assert.equal(minRandomFaults(P5M), 4);
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const perAct = (faults) => ["OA", "KL", "FW", "OF"].map((act) => [...faults].filter((id) => id.startsWith(`P5M-${act}-`)).length);
  for (const count of [4, 5, 12, 21, 22]) {
    for (let run = 0; run < 200; run++) {
      const faults = randomFaults(P5M, count, random);
      const counts = perAct(faults);
      assert.equal(faults.size, count);
      assert.ok(counts.every((n) => n >= 1), `${count}: ${counts}`);
      assert.equal(counts[3], 1);
    }
  }
  // 22 is every item of the first three acts and one operator of Observasi final.
  const all = randomFaults(P5M, 22, random);
  assert.equal([...all].filter((id) => !id.startsWith("P5M-OF-")).length, 21);
  assert.throws(() => randomFaults(P5M, 23), RangeError);
  assert.throws(() => randomFaults(P5M, 3), RangeError);
  // With 4, each act gets exactly one.
  assert.deepEqual(perAct(randomFaults(P5M, 4, random)), [1, 1, 1, 1]);
});

test("item IDs are unique and follow the Unity format", () => {
  const ids = P5M.acts.flatMap((a) => a.items.map((_, i) => itemId(a, i)));
  assert.equal(new Set(ids).size, 28);
  assert.ok(ids.every((id) => /^P5M-(OA|KL|FW|OF)-0[1-7]$/.test(id)));
});

test("Change Shift follows the sheet: 5 acts, 24 items, IDs in the Unity format", () => {
  assert.equal(MODELS.HotSeatChangeShift, CHANGE_SHIFT);
  assert.deepEqual(CHANGE_SHIFT.acts.map((a) => a.items.length), [6, 3, 5, 5, 5]);
  const ids = CHANGE_SHIFT.acts.flatMap((a) => a.items.map((_, i) => itemId(a, i)));
  assert.equal(new Set(ids).size, 24);
  assert.ok(ids.every((id) => /^HSC-(KA|KP|KM|KC|KK)-0[1-6]$/.test(id)));
  // Each issue belongs to its own act.
  assert.ok(CHANGE_SHIFT.acts.every((a) => a.items.every(([issueId]) => issueId.startsWith(`${a.actId}-`))));
  assert.deepEqual([itemLabel(CHANGE_SHIFT.acts[0], 1), itemLabel(CHANGE_SHIFT.acts[4], 0), itemLabel(P5M.acts[0], 2)], ["Titik 2", "Unit 1", "Operator 3"]);
});

test("Change Shift uses the same score rule, and the random setup gives 5 to 24 Not-good", () => {
  const setup = buildSetup(CHANGE_SHIFT, new Set(["HSC-KA-02", "HSC-KK-02"]));
  assert.deepEqual(setup.acts, [
    { actId: "HSC-KA", findings: [{ id: "HSC-KA-02", issueId: "HSC-KA-BUNDWALL" }] },
    { actId: "HSC-KK", findings: [{ id: "HSC-KK-02", issueId: "HSC-KK-ANTRI" }] },
  ]);
  // Found the bundwall, missed the queue, wrongly rated Titik 1 as Not-good. The rest is Ignored.
  const result = scoreSession(CHANGE_SHIFT, { setup, answers: { "HSC-KA-02": "NotGood", "HSC-KA-01": "NotGood" } });
  assert.deepEqual([result.points, result.total, result.found, result.faults], [22, 24, 1, 2]);
  assert.deepEqual([minRandomFaults(CHANGE_SHIFT), maxFaults(CHANGE_SHIFT)], [5, 24]);
  for (const count of [5, 13, 24]) {
    const faults = randomFaults(CHANGE_SHIFT, count);
    assert.equal(faults.size, count);
    assert.ok(CHANGE_SHIFT.acts.every((a) => [...faults].some((id) => id.startsWith(`${a.actId}-`))));
  }
});
