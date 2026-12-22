// P5M setup model. Source of the acts and texts: sheet "VR-Operation-2026-Ideation", tab "[P5M]".
// Act and issue IDs: P5M_Issues.asset in the Unity repo. The output of buildSetup matches SessionData.cs there.
const P5M = {
  moduleId: "P5M",
  acts: [
    { actId: "P5M-OA", name: "Observasi attitude", items: [
      ["P5M-OA-ARAH", "Menghadap GL", "Tidak menghadap GL"],
      ["P5M-OA-ROKOK", "Tidak merokok", "Merokok"],
      ["P5M-OA-HP", "Tidak menggunakan handphone", "Menggunakan handphone"],
      ["P5M-OA-POSTUR", "Postur tegap", "Postur santai"],
      ["P5M-OA-NGOBROL", "Tidak mengobrol", "Mengobrol"],
      ["P5M-OA-TELAT", "Tidak terlambat", "Terlambat"],
      ["P5M-OA-IKUT", "Mengikuti P5M", "Tidak mau mengikuti P5M"],
    ] },
    { actId: "P5M-KL", name: "Observasi kelengkapan", items: [
      ["P5M-KL-BAJU", "Baju tidak dikeluarkan", "Baju dikeluarkan"],
      ["P5M-KL-ROMPI", "Rompi dikancingkan", "Rompi tidak dikancingkan"],
      ["P5M-KL-HELM", "Menggunakan helm", "Tidak menggunakan helm"],
      ["P5M-KL-CARAHELM", "Helm sesuai", "Helm miring"],
      ["P5M-KL-HELMKOTOR", "Helm bersih", "Helm kotor"],
      ["P5M-KL-STIKER", "Helm rapi", "Helm banyak stiker"],
      // Proposed ID: the Unity catalog has no belt issue yet.
      ["P5M-KL-IKATPINGGANG", "Menggunakan ikat pinggang", "Tidak menggunakan ikat pinggang"],
    ] },
    { actId: "P5M-FW", name: "Cek fit to work", items: Array(7).fill(
      ["P5M-FW-FORM", "Sudah melaksanakan fit to work", "Belum melaksanakan fit to work"]) },
    { actId: "P5M-OF", name: "Observasi final", maxFaults: 1, items: Array(7).fill(
      ["P5M-OF-BARISAN", "Tidak ada yang meninggalkan barisan", "Meninggalkan barisan dan mengambil air minum"]) },
  ],
};

const itemId = (act, index) => `${act.actId}-${String(index + 1).padStart(2, "0")}`;

// faults: Set of item IDs that the instructor set to Not-good. VR reads every item that is not listed as Good.
function buildSetup(module, faults) {
  return {
    moduleId: module.moduleId,
    acts: module.acts.map((act) => ({
      actId: act.actId,
      findings: act.items
        .map(([issueId], i) => ({ id: itemId(act, i), issueId }))
        .filter(({ id }) => faults.has(id)),
    })).filter((act) => act.findings.length),
  };
}

// Rules: docs/storyboard-p5m/p5m-scoring-rules.md.
// answers: first answer of the GL for each item ID, "Good" or "NotGood". No answer means Ignored.
// A session without answers did not end, so it has no points.
function scoreSession(module, { setup, answers }) {
  const faultIds = new Set(setup.acts.flatMap((act) => act.findings.map((finding) => finding.id)));
  const acts = module.acts.map((act) => ({
    name: act.name,
    items: act.items.map(([, good, bad], i) => {
      const id = itemId(act, i);
      const fault = faultIds.has(id);
      const answer = answers ? answers[id] ?? "Ignored" : null;
      return { fault, text: fault ? bad : good, answer, point: answer !== null && fault === (answer === "NotGood") };
    }),
  }));
  const items = acts.flatMap((act) => act.items);
  const faults = items.filter((item) => item.fault);
  return {
    acts,
    points: items.filter((item) => item.point).length,
    total: items.length,
    faults: faults.length,
    found: faults.filter((item) => item.point).length,
  };
}

// Highest number of Not-good items: all items, but maxFaults in an act (P5M: 7 + 7 + 7 + 1 = 22).
const maxFaults = (module) => module.acts.reduce((sum, act) => sum + (act.maxFaults ?? act.items.length), 0);

// Lowest count for the random setup: one Not-good item in each act (user decision, 2026-12-22).
const minRandomFaults = (module) => module.acts.length;

// Random Not-good items for the "Acak kondisi" button: at least 1 in each act, and each act keeps its maxFaults.
function randomFaults(module, count, random = Math.random) {
  const [min, max] = [minRandomFaults(module), maxFaults(module)];
  if (!Number.isInteger(count) || count < min || count > max) throw new RangeError(`count must be ${min} to ${max}`);
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const faults = new Set();
  const perAct = new Map();
  const add = (act, id) => {
    faults.add(id);
    perAct.set(act, (perAct.get(act) ?? 0) + 1);
  };
  const ids = (act) => act.items.map((_, i) => itemId(act, i));
  // First one item in each act, then the rest from all items that are left.
  module.acts.forEach((act) => add(act, shuffle(ids(act))[0]));
  const pool = shuffle(module.acts.flatMap((act) => ids(act).filter((id) => !faults.has(id)).map((id) => ({ act, id }))));
  for (const { act, id } of pool) {
    if (faults.size === count) break;
    if (perAct.get(act) < (act.maxFaults ?? act.items.length)) add(act, id);
  }
  return faults;
}

if (typeof module !== "undefined") module.exports = { P5M, itemId, buildSetup, scoreSession, maxFaults, minRandomFaults, randomFaults };
