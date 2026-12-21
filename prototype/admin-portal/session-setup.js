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

if (typeof module !== "undefined") module.exports = { P5M, itemId, buildSetup, scoreSession };
