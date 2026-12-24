const sessionId = new URLSearchParams(location.search).get("id");
let session = loadSessions().find((s) => s.id === sessionId);

const longDate = (iso) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString("id-ID", { dateStyle: "long" })} ${iso.slice(11, 16)}`;
};
const fraction = (value, total) => `<dd><span class="${value ? "" : "is-zero"}">${value}</span> / ${total}</dd>`;
const resultRow = (iconName, label, value) => `<div><dt>${icon(iconName, "")}${label}</dt>${value}</div>`;

function renderItem(item, index, act) {
  // Before the session, there is no answer. Ignored: the GL did not rate the operator.
  const answer = item.answer ? (item.answer === "NotGood" ? "Not-good" : item.answer) : "-";
  // No colour before the session: there is nothing to compare yet.
  const result = item.answer ? (item.point ? "is-match" : "is-wrong") : "";
  const box = item.answer ? (item.point ? "checkbox-checked" : "checkbox-wrong") : "checkbox";
  const boxText = item.answer ? (item.point ? "Sesuai: 1 poin" : "Tidak sesuai: 0 poin") : "Belum ada jawaban";
  return `<li class="${result}"><span>${index + 1}.</span><span>${itemLabel(act, index)}</span><span>Condition:</span>
    <strong class="${item.fault ? "is-notgood" : "is-good"}">${item.fault ? "Not-good" : "Good"}</strong>
    <span>${item.text}</span><strong class="act__gl"><span class="visually-hidden">Jawaban GL: </span>${answer}</strong>
    <img src="${ICONS}/${box}.svg" alt="${boxText}"></li>`;
}

function render() {
  $("crumb").textContent = `${longDate(session.date)} ${session.employee}`.replaceAll(" ", "-");
  $("details").innerHTML = [
    ["Tanggal sesi", "today", longDate(session.date)],
    ["Nama karyawan", "person", session.employee],
    ["Nomor karyawan", "pin", session.employeeNumber || "-"],
    ["Materi", "module-grey", MODULES[session.setup.moduleId]],
    ["Status", "flag", null],
    ["Shift", "day", session.shift],
    ["Cuaca", session.weather === "Clear" ? "day" : "rain", session.weather],
    ["Tanggal dibuat", "assignment", longDate(session.createdAt ?? session.date)],
  ].map(([title, iconName, text]) => `<div class="vrb-item vrb-item--detail" title="${title}"><span class="vrb-item__icon">${icon(iconName, "")}</span><span class="vrb-item__label">${text === null
    ? `<span class="vrb-badge vrb-badge--${session.status.toLowerCase()}">${session.status}</span>` : escapeHtml(text)}</span></div>`).join("");

  // Edit, delete and start are only for a Pending session.
  document.querySelectorAll("[data-pending]").forEach((button) => {
    button.disabled = session.status !== "Pending";
    button.title = button.disabled ? "Hanya untuk sesi Pending" : button.getAttribute("aria-label") ?? "";
  });
  $("observation").value = session.observation ?? "";

  const duration = resultRow("timer", "Duration:", `<dd>${session.duration ?? "00:00:00"}</dd>`);
  const model = MODELS[session.setup.moduleId];
  if (!model) {
    $("result").innerHTML = duration + resultRow("score", "Score:", `<dd>${session.score === null ? "-" : `${session.score}%`}</dd>`);
    $("acts").innerHTML = '<div class="vrb-alert vrb-alert--info"><span>Rincian per item belum tersedia untuk materi ini.</span></div>';
    return;
  }

  const { acts, points, total, faults, found } = scoreSession(model, session);
  $("result").innerHTML = duration
    + resultRow("score", "Score:", fraction(points, total))
    + resultRow("flag", "Faults found:", faults ? fraction(found, faults) : "<dd>-</dd>");
  // Screen readers get the label in each answer, so the heading is only visual.
  const columns = acts.some(({ items }) => items.some((item) => item.answer))
    ? '<div class="act__columns" aria-hidden="true"><span></span><span></span><span class="act__spacer">Condition:</span><span></span><span></span><span>Jawaban GL</span></div>' : "";
  $("acts").innerHTML = acts.map(({ name, items }, a) => `
    <details class="act act--result" open>
      <summary><span class="act__name">${name}</span><span class="act__points">${fraction(items.filter((item) => item.point).length, items.length).replace(/<\/?dd>/g, "")}</span>${icon("expand-less", "")}</summary>
      ${columns}<ol>${items.map((item, i) => renderItem(item, i, model.acts[a])).join("")}</ol>
    </details>`).join("");
}

function notFound() {
  $("content").hidden = true;
  $("crumb").textContent = "Tidak ditemukan";
  notify("danger", "Sesi tidak ditemukan. Sesi ini mungkin sudah dihapus. Buka sesi dari daftar sesi.");
}
// Back to the list with its last filters, sort and page
document.querySelector(".vrb-breadcrumb a").href = listUrl();
if (session) render();
else notFound();

// On this page, the result of an edit is only a toast (Figma "Edit sesi / 8").
$("edit").addEventListener("click", () => openSessionForm(session, { summary: false }));
$("delete").addEventListener("click", async () => {
  if (!await confirmDelete(session)) return;
  if (deletePendingSession(session.id)) {
    flash("success", "Sesi berhasil dihapus");
    location.href = listUrl();
  } else {
    toast("danger", "Sesi tidak dihapus: sesi ini sudah dihapus atau tidak lagi Pending.");
  }
});
// After an edit, or a change in another tab
const reload = () => {
  session = loadSessions().find((s) => s.id === sessionId);
  if (session) render();
  else notFound();
};
document.addEventListener("sessions:changed", reload);
window.addEventListener("storage", reload);

$("observation").addEventListener("input", () => $("saved").textContent = "");
$("note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  // Read again, because another tab can have changes.
  saveSessions(loadSessions().map((s) => (s.id === session.id ? { ...s, observation: $("observation").value } : s)));
  $("saved").textContent = "Catatan tersimpan.";
});
