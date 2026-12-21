const session = loadSessions().find((s) => s.id === new URLSearchParams(location.search).get("id"));

const longDate = (iso) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString("id-ID", { dateStyle: "long" })} ${iso.slice(11, 16)}`;
};
const fraction = (value, total) => `<dd><span class="${value ? "" : "is-zero"}">${value}</span> / ${total}</dd>`;
const resultRow = (iconName, label, value) => `<div><dt>${icon(iconName, "")}${label}</dt>${value}</div>`;

function renderItem(item, index) {
  // Before the session, there is no answer. Ignored: the GL did not rate the operator.
  const answer = item.answer ? `GL: ${item.answer === "NotGood" ? "Not-good" : item.answer}` : "-";
  return `<li><span>${index + 1}.</span><span>Operator ${index + 1}</span><span>Condition:</span>
    <strong class="${item.fault ? "is-notgood" : "is-good"}">${item.fault ? "Not-good" : "Good"}</strong>
    <span>${item.text}</span><strong>${answer}</strong>
    <img src="${ICONS}/${item.point ? "checkbox-checked" : "checkbox"}.svg" alt="${item.point ? "Dapat 1 poin" : "Tidak ada poin"}"></li>`;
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

  document.querySelectorAll("[data-missing]").forEach((button) => {
    button.disabled = session.status !== "Pending";
  });
  $("observation").value = session.observation ?? "";

  const duration = resultRow("timer", "Duration:", `<dd>${session.duration ?? "00:00:00"}</dd>`);
  if (session.setup.moduleId !== P5M.moduleId) {
    $("result").innerHTML = duration + resultRow("score", "Score:", `<dd>${session.score === null ? "-" : `${session.score}%`}</dd>`);
    $("acts").innerHTML = '<div class="vrb-alert vrb-alert--info"><span>Rincian per operator baru tersedia untuk materi Area P5M.</span></div>';
    return;
  }

  const { acts, points, total, faults, found } = scoreSession(P5M, session);
  $("result").innerHTML = duration
    + resultRow("score", "Score:", fraction(points, total))
    + resultRow("flag", "Faults found:", faults ? fraction(found, faults) : "<dd>-</dd>");
  $("acts").innerHTML = acts.map(({ name, items }) => `
    <details class="act act--result" open>
      <summary><span class="act__name">${name}</span><span class="act__points">${fraction(items.filter((item) => item.point).length, items.length).replace(/<\/?dd>/g, "")}</span>${icon("expand-less", "")}</summary>
      <ol>${items.map(renderItem).join("")}</ol>
    </details>`).join("");
}

if (session) render();
else {
  $("content").hidden = true;
  $("crumb").textContent = "Tidak ditemukan";
  notify("danger", "Sesi tidak ditemukan. Buka sesi dari daftar sesi.");
}

$("observation").addEventListener("input", () => $("saved").textContent = "");
$("note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  // Read again, because another tab can have changes.
  saveSessions(loadSessions().map((s) => (s.id === session.id ? { ...s, observation: $("observation").value } : s)));
  $("saved").textContent = "Catatan tersimpan.";
});
