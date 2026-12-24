// Session data for all portal screens: sample data, storage, filter, sort and CSV.
// Needs session-setup.js.
if (typeof require !== "undefined") Object.assign(globalThis, require("./session-setup.js"));

// Module IDs: ModuleCatalog.asset in the Unity repo.
const MODULES = {
  P5M: "Area P5M", HotSeatChangeShift: "Change shift", RCI: "Jalan (RCI)",
  DCI: "Disposal (DCI)", FCI: "Front (FCI)", DrillingBlasting: "Drilling & blasting",
};
// One item in the card summary for each group
const STATUS_GROUPS = { pending: ["Pending"], expired: ["Expired", "Abandoned"], passed: ["Lulus"], failed: ["Gagal"] };

// Sample people with invented names and numbers. The portal gets the real list from "Daftar karyawan".
const EMPLOYEES = [["Andi Wibowo", "100000001"], ["Budi Santoso", "100000002"], ["Rian Pratama", "100000003"], ["Agus Wijaya", "100000004"]];
const INSTRUCTORS = ["Dedi Kurniawan", "Hendra Gunawan"];
// Shift and weather of the VR scene. The weather list is a proposal (the VR build reads neither yet).
const SHIFTS = ["Day shift", "Night shift"];
const WEATHERS = ["Clear", "Fog", "Heavy rain"];

// Local time, because the portal shows the time of the site.
const isoDay = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
const daysBefore = (day, count) => {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() - count);
  return isoDay(date);
};

// Samples by position: faults in the setup, items that the GL rated wrong, and duration.
// Item IDs without the module prefix (P5M or HSC). The first one has the setup of the Figma frame 8020:9335.
const SAMPLE_SETUPS = {
  1: { faults: "OA-03 OA-05 OA-07 KL-03 KL-05 KL-07 FW-03 FW-05 FW-07 OF-03" },
  2: { faults: "KA-02 KA-05 KP-02 KM-02 KM-04 KC-02 KC-05 KK-02" },
  3: { faults: "OA-02 OA-05 KL-03 KL-06 FW-04", wrong: "KL-06 OA-04", duration: "00:16:24" },
  6: { faults: "OA-03 KL-03" },
  7: { faults: "OA-03 KL-01 FW-02 OF-05", wrong: "FW-02 OF-05 OA-01 KL-04", duration: "00:14:05" },
  9: { faults: "OA-01 OA-07 KL-02 KL-05 FW-06 OF-02", wrong: "KL-05", duration: "00:18:40" },
  10: { faults: "OA-02 OA-04 OA-06 KL-03 KL-05 KL-07 FW-01 FW-07", wrong: "OA-02 OA-04 OA-06 KL-05 KL-07 FW-01 FW-07 OA-01 KL-02 FW-03", duration: "00:11:52" },
  13: { faults: "KA-01 KA-05 KP-01 KM-03 KC-03 KC-05 KK-01 KK-04", wrong: "KA-05 KC-03 KK-04 KP-02 KM-01 KC-01", duration: "00:21:30" },
};
function sampleSetup(model, { faults, wrong, duration }) {
  const prefix = model.acts[0].actId.split("-")[0];
  const ids = (text) => new Set(text.split(" ").map((id) => `${prefix}-${id}`));
  const faultIds = ids(faults);
  const setup = buildSetup(model, faultIds);
  if (!wrong) return { setup };
  const wrongIds = ids(wrong);
  const answers = {};
  model.acts.forEach((act) => act.items.forEach((_, i) => {
    const id = itemId(act, i);
    // The GL does not rate item 6 when that item is Good.
    if (i === 5 && !faultIds.has(id) && !wrongIds.has(id)) return;
    answers[id] = faultIds.has(id) !== wrongIds.has(id) ? "NotGood" : "Good";
  }));
  const { points, total } = scoreSession(model, { setup, answers });
  return { setup, answers, duration, score: Math.round((points / total) * 100) };
}

// Illustrative results, not real ones: days ago, time, employee (null = guest), module, instructor, status, score, note.
// The score of a session with a setup model (P5M, Change Shift) comes from its answers.
const sampleSessions = (today) => [
  [0, "07:30", 0, "P5M", 0, "Pending", null, "Refresher cuti Q4"],
  [0, "07:00", 1, "HotSeatChangeShift", 0, "Pending", null, "Refresher cuti Q4"],
  [1, "08:15", 2, "P5M", 1, "Lulus", null, "GL baru"],
  [2, "10:00", 3, "RCI", 0, "Gagal", 71, "Ulang setelah konsultasi"],
  [3, "13:30", 0, "FCI", 1, "Lulus", 89, ""],
  [4, "08:00", 1, "P5M", 0, "Abandoned", null, "Baterai headset habis"],
  [6, "09:45", null, "P5M", 1, "Lulus", null, "Kunjungan tamu"],
  [9, "07:30", 2, "DCI", 0, "Expired", null, ""],
  [12, "10:30", 3, "P5M", 0, "Lulus", null, "Refresher cuti Q4"],
  [18, "08:30", 3, "P5M", 1, "Gagal", null, "Ulang setelah konsultasi"],
  [25, "14:00", 0, "DrillingBlasting", 1, "Expired", null, ""],
  [40, "09:00", null, "RCI", 0, "Abandoned", null, "Kunjungan tamu"],
  [50, "07:15", 1, "HotSeatChangeShift", 1, "Gagal", null, "Ulang setelah konsultasi"],
].map(([ago, time, person, moduleId, instructor, status, score, note], i) => ({
  id: `sample-${i + 1}`,
  date: `${daysBefore(today, ago)}T${time}`,
  type: person === null ? "Guest" : "Karyawan",
  employee: person === null ? "Tamu" : EMPLOYEES[person][0],
  employeeNumber: person === null ? "" : EMPLOYEES[person][1],
  instructor: INSTRUCTORS[instructor],
  shift: "Day shift",
  weather: i ? "Clear" : "Heavy rain",
  createdAt: `${daysBefore(today, ago + 1)}T${time}`,
  note,
  status,
  score,
  setup: { moduleId, acts: [] },
  ...(SAMPLE_SETUPS[i + 1] ? sampleSetup(MODELS[moduleId], SAMPLE_SETUPS[i + 1]) : {}),
}));

// shortcut: localStorage of this browser, replace with the portal API when it exists
const KEY = "vrb-sessions";
const SAMPLE_VERSION = "3"; // increase it when the samples change
const saveSessions = (sessions) => localStorage.setItem(KEY, JSON.stringify(sessions));
function loadSessions() {
  const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  // The first version of the create screen saved sessions without id, type and score.
  const sessions = stored.map((s, i) => ({ id: `${s.date}-${i}`, type: "Karyawan", score: null, ...s }));
  if (localStorage.getItem(`${KEY}-samples`) === SAMPLE_VERSION) return sessions;
  const updated = [...sessions.filter((s) => !s.id.startsWith("sample-")), ...sampleSessions(isoDay(new Date()))];
  saveSessions(updated);
  localStorage.setItem(`${KEY}-samples`, SAMPLE_VERSION);
  return updated;
}

// Only a Pending session can change: a session with a result is a training record.
// Both read the storage again, because another tab can have changed it. They return false when the change is not allowed.
function updatePendingSession(id, changes) {
  const sessions = loadSessions();
  const index = sessions.findIndex((s) => s.id === id);
  if (index < 0 || sessions[index].status !== "Pending") return false;
  const now = new Date();
  sessions[index] = { ...sessions[index], ...changes, id, status: "Pending", updatedAt: `${isoDay(now)}T${now.toTimeString().slice(0, 5)}` };
  saveSessions(sessions);
  return true;
}
function deletePendingSession(id) {
  const sessions = loadSessions();
  const session = sessions.find((s) => s.id === id);
  if (!session || session.status !== "Pending") return false;
  saveSessions(sessions.filter((s) => s !== session));
  return true;
}

const PERIODS = {
  all: () => true,
  today: (day, today) => day === today,
  week: (day, today) => day > daysBefore(today, 7) && day <= today,
  month: (day, today) => day.slice(0, 7) === today.slice(0, 7),
};
const inPeriod = (sessions, period, today) => sessions.filter((s) => PERIODS[period](s.date.slice(0, 10), today));

// An empty filter value means "all".
function filterSessions(sessions, { search = "", day, type, module, instructor, status }) {
  const text = search.trim().toLowerCase();
  return sessions.filter((s) =>
    (!text || `${s.employee} ${s.employeeNumber}`.toLowerCase().includes(text)) &&
    (!day || s.date.startsWith(day)) &&
    (!type || s.type === type) &&
    (!module || s.setup.moduleId === module) &&
    (!instructor || s.instructor === instructor) &&
    (!status || STATUS_GROUPS[status].includes(s.status)));
}

const SORT_VALUES = { module: (s) => MODULES[s.setup.moduleId], score: (s) => s.score ?? -1 };
function sortSessions(sessions, key, direction) {
  const value = SORT_VALUES[key] ?? ((s) => s[key]);
  return [...sessions].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return direction * (typeof x === "number" ? x - y : x.localeCompare(y, "id"));
  });
}

function toCsv(sessions) {
  const rows = sessions.map((s) => [s.date.replace("T", " "), s.type, s.employee, s.employeeNumber, MODULES[s.setup.moduleId], s.instructor, s.shift, s.weather, s.status, s.score ?? "", s.note]);
  // The quote before = + - @ stops Excel from running a note as a formula.
  const cell = (value) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  return [["Tanggal", "Tipe", "Nama karyawan", "Nomor karyawan", "Materi", "Instruktur", "Shift", "Cuaca", "Status", "Nilai (%)", "Catatan"], ...rows]
    .map((row) => row.map(cell).join(",")).join("\r\n");
}

if (typeof module !== "undefined") module.exports = { sampleSessions, inPeriod, filterSessions, sortSessions, toCsv, isoDay, loadSessions, updatePendingSession, deletePendingSession };
