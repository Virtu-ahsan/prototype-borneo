// Label, sort key, fixed width
const COLUMNS = [["#", null, 58], ["Actions", null, 204], ["Tanggal", "date"], ["Nama karyawan", "employee"], ["Nomor karyawan", "employeeNumber"], ["Materi", "module"], ["Status", "status", 132], ["Nilai", "score", 84], ["Catatan", "note"]];
// Label, status filter, icon, item modifier
const STATUS_ITEMS = [["Total sesi", "", "session-total", "wide"], ["Total sesi pending", "pending", "session-pending", "pending"], ["Total sesi expired & abandoned", "expired", "session-expired", "expired"], ["Total sesi lulus", "passed", "session-passed", "passed"], ["Total sesi gagal", "failed", "session-failed", "failed"]];

const filters = $("filters").elements;
let sessions = loadSessions();
let sort = { key: "date", direction: -1 };
let page = 1;
const SORT_KEYS = COLUMNS.map(([, key]) => key).filter(Boolean);

filters.module.insertAdjacentHTML("beforeend", Object.entries(MODULES).map(([id, name]) => `<option value="${id}">${escapeHtml(name)}</option>`).join(""));
filters.instructor.insertAdjacentHTML("beforeend", INSTRUCTORS.map((name) => `<option>${escapeHtml(name)}</option>`).join(""));
$("head").innerHTML = COLUMNS.map(([label, key, width]) => `<th scope="col"${width ? ` style="width:${width}px"` : ""}>${key ? `<button class="vrb-table__sort" type="button" data-sort="${key}">${label}${icon("sort", "")}</button>` : label}</th>`).join("");

const inSelectedPeriod = () => inPeriod(sessions, $("period").value, isoDay(new Date()));

const countItem = (label, count, iconName, modifier, filter) => `
  <div class="vrb-item ${modifier ? `vrb-item--${modifier}` : ""}"><span class="vrb-item__icon">${icon(iconName, "")}</span><span class="vrb-item__label" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
  <button class="vrb-item__count" type="button" ${filter} aria-label="${escapeHtml(label)}: ${count}. Tampilkan di tabel">${count}</button></div>`;

function renderCounts(list) {
  $("status-counts").innerHTML = STATUS_ITEMS.map(([label, status, iconName, modifier]) =>
    countItem(label, filterSessions(list, { status }).length, iconName, modifier, `data-status="${status}"`)).join("");
  $("module-counts").innerHTML = Object.entries(MODULES).map(([id, name]) =>
    countItem(name, filterSessions(list, { module: id }).length, "module", "", `data-module="${id}"`)).join("");
}

function row(s, number) {
  const pending = s.status === "Pending";
  const name = escapeHtml(s.employee);
  const action = (id, label, iconName, enabled, type = "secondary") =>
    `<button class="vrb-btn vrb-btn--${type} vrb-btn--icon-only" type="button" data-action="${id}" data-id="${escapeHtml(s.id)}" aria-label="${label} sesi ${name}" title="${enabled ? label : `${label}: hanya untuk sesi Pending`}"${enabled ? "" : " disabled"}>${icon(iconName)}</button>`;
  const date = new Date(s.date);
  return `<tr>
    <td>${number}.</td>
    <td><span class="vrb-table__actions"><a class="vrb-btn vrb-btn--secondary vrb-btn--icon-only" href="session-detail.html?id=${encodeURIComponent(s.id)}" aria-label="Lihat sesi ${name}" title="Lihat">${icon("view")}</a>${action("edit", "Edit", "edit", pending)}${action("delete", "Hapus", "delete", pending, "danger")}${action("run", "Jalankan", "play", pending)}</span></td>
    <td title="${date.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}">${date.toLocaleDateString("id-ID", { dateStyle: "long" })}</td>
    <td>${name}</td>
    <td>${escapeHtml(s.employeeNumber || "-")}</td>
    <td>${escapeHtml(MODULES[s.setup.moduleId])}</td>
    <td><span class="vrb-badge vrb-badge--${s.status.toLowerCase()}">${s.status}</span></td>
    <td><strong>${s.score === null ? "-" : `${s.score}%`}</strong></td>
    <td title="${escapeHtml(s.note)}">${escapeHtml(s.note || "-")}</td>
  </tr>`;
}

function render() {
  const inScope = inSelectedPeriod();
  renderCounts(inScope);

  const list = sortSessions(filterSessions(inScope, Object.fromEntries(new FormData($("filters")))), sort.key, sort.direction);
  const size = Number($("size").value);
  const last = Math.max(1, Math.ceil(list.length / size));
  page = Math.min(page, last);
  const from = (page - 1) * size;
  const visible = list.slice(from, from + size);

  $("rows").innerHTML = visible.map((s, i) => row(s, from + i + 1)).join("")
    || `<tr><td colspan="${COLUMNS.length}">Tidak ada sesi untuk filter ini.</td></tr>`;
  $("count").textContent = list.length ? `${from + 1}-${from + visible.length} of ${list.length}` : "0 of 0";

  // Five page numbers, with the current page in the middle when possible
  const first = Math.max(1, Math.min(page - 2, last - 4));
  const numbers = Array.from({ length: Math.min(5, last) }, (_, i) => first + i);
  const step = (target, label, iconName) => `<button class="vrb-btn vrb-btn--secondary vrb-btn--icon-only" type="button" data-page="${target}" aria-label="${label}"${target < 1 || target > last ? " disabled" : ""}>${icon(iconName)}</button>`;
  $("pages").innerHTML = step(page - 1, "Halaman sebelumnya", "page-previous")
    + numbers.map((n) => `<button class="vrb-btn vrb-btn--${n === page ? "primary" : "secondary"} vrb-btn--icon-only" type="button" data-page="${n}" aria-label="Halaman ${n}"${n === page ? ' aria-current="page"' : ""}>${n}</button>`).join("")
    + step(page + 1, "Halaman berikutnya", "page-next");

  document.querySelectorAll("[data-sort]").forEach((button) => {
    const active = button.dataset.sort === sort.key;
    button.querySelector("img").src = `${ICONS}/${active ? "arrow-drop-down" : "sort"}.svg`;
    if (active) button.parentElement.setAttribute("aria-sort", sort.direction === 1 ? "ascending" : "descending");
    else button.parentElement.removeAttribute("aria-sort");
  });
  saveState();
}

// The list state is in the URL: "back" from the session detail keeps the filters, the sort and the page (user request 2026-12-24).
// Only values that are not the default go into the URL. The menu item "Sesi virtual" opens the list without a query.
const DEFAULTS = { period: $("period").value, size: $("size").value };
function saveState() {
  const params = new URLSearchParams();
  for (const [name, value] of new FormData($("filters"))) if (value) params.set(name, value);
  for (const id of ["period", "size"]) if ($(id).value !== DEFAULTS[id]) params.set(id, $(id).value);
  if (sort.key !== "date" || sort.direction !== -1) params.set("sort", `${sort.direction === 1 ? "" : "-"}${sort.key}`);
  if (page > 1) params.set("page", page);
  const query = params.size ? `?${params}` : "";
  history.replaceState(null, "", location.pathname + query);
  sessionStorage.setItem(LIST_QUERY, query);
}
// Anyone can change the URL: a select takes only one of its options, and the sort only a column key.
function restoreState() {
  const params = new URLSearchParams(location.search);
  for (const [name, value] of params) {
    const field = ["period", "size"].includes(name) ? $(name) : filters.namedItem(name);
    if (!field || !("value" in field)) continue;
    if (field.tagName === "SELECT" && ![...field.options].some((option) => option.value === value)) continue;
    field.value = value;
  }
  const [, minus, key] = (params.get("sort") ?? "").match(/^(-?)(\w+)$/) ?? [];
  if (SORT_KEYS.includes(key)) sort = { key, direction: minus ? -1 : 1 };
  page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
}

function showMore(open) {
  $("more").hidden = !open;
  $("more-toggle").setAttribute("aria-expanded", open);
}

const firstPage = () => {
  page = 1;
  render();
};
$("filters").addEventListener("input", firstPage);
$("filters").addEventListener("submit", (event) => event.preventDefault());
// The reset event fires before the browser clears the fields.
$("filters").addEventListener("reset", () => setTimeout(firstPage));
$("period").addEventListener("change", firstPage);
$("size").addEventListener("change", firstPage);
$("more-toggle").addEventListener("click", () => showMore($("more").hidden));

$("head").addEventListener("click", ({ target }) => {
  const key = target.closest("[data-sort]")?.dataset.sort;
  if (!key) return;
  sort = { key, direction: key === sort.key ? -sort.direction : 1 };
  firstPage();
});

$("pages").addEventListener("click", ({ target }) => {
  const button = target.closest("[data-page]");
  if (!button) return;
  page = Number(button.dataset.page);
  render();
  $("scroll").scrollTop = 0;
  $("pages").querySelector("[aria-current]").focus();
});

// A count shows its sessions in the table.
document.querySelector(".vrb-card--counts").addEventListener("click", ({ target }) => {
  if (!target.matches(".vrb-item__count")) return;
  const { status = "", module = "" } = target.dataset;
  $("filters").reset();
  filters.status.value = status;
  filters.module.value = module;
  showMore(status !== "");
  $("scroll").focus();
});

$("create-open").addEventListener("click", () => openSessionForm());

$("rows").addEventListener("click", async ({ target }) => {
  const button = target.closest("[data-action]");
  if (!button) return;
  const session = sessions.find((s) => s.id === button.dataset.id);
  if (button.dataset.action === "run") notifyMissing("Jalankan sesi");
  if (button.dataset.action === "edit") openSessionForm(session);
  if (button.dataset.action === "delete" && await confirmDelete(session)) {
    const deleted = deletePendingSession(session.id);
    toast(deleted ? "success" : "danger", deleted ? "Sesi berhasil dihapus" : "Sesi tidak dihapus: sesi ini sudah dihapus atau tidak lagi Pending.");
    document.dispatchEvent(new Event("sessions:changed"));
  }
});

$("export").addEventListener("click", () => {
  const list = sortSessions(inSelectedPeriod(), "date", -1);
  const link = document.createElement("a");
  // The first character tells Excel that the file is UTF-8.
  link.href = URL.createObjectURL(new Blob(["\uFEFF", toCsv(list)], { type: "text/csv" }));
  link.download = `hasil-sesi-${$("period").value}-${isoDay(new Date())}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  notify("success", `${list.length} sesi diekspor ke ${link.download}.`);
});

// A new session from the dialog, or a change in another tab
document.addEventListener("sessions:changed", () => {
  sessions = loadSessions();
  render();
});
window.addEventListener("storage", () => {
  sessions = loadSessions();
  render();
});

restoreState();
// The status filter is in the "more" panel: open it when it has a value.
showMore(filters.status.value !== "");
render();
