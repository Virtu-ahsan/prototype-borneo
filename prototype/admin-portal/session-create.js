// "Tambah sesi" dialog on the session list. Source: Figma "[2026] VR Borneo", flow 8051:32890.
// Tab 1: date, employee, material, instructor, shift and weather. Tab 2: the Not-good operators of each act, set by hand or at random.
const create = $("create");
const form = $("create-form");
const fields = form.elements;
const MODULE_MODELS = { P5M };
const MAX_FAULTS = maxFaults(P5M);
const MIN_FAULTS = minRandomFaults(P5M);
let faults = new Set();
let openAct = null;

fields.employee.insertAdjacentHTML("beforeend", EMPLOYEES.map(([name, number], i) => `<option value="${i}">${escapeHtml(`${name} - ${number}`)}</option>`).join(""));
fields.module.insertAdjacentHTML("beforeend", Object.entries(MODULES).map(([id, name]) => MODULE_MODELS[id]
  ? `<option value="${id}">${escapeHtml(name)}</option>` : `<option disabled>${escapeHtml(name)} (belum tersedia)</option>`).join(""));
// Instructor, shift and weather have no Figma design yet. They use the same field as the other details.
for (const [field, values] of [[fields.instructor, INSTRUCTORS], [fields.shift, SHIFTS], [fields.weather, WEATHERS]]) {
  field.insertAdjacentHTML("beforeend", values.map((value) => `<option>${escapeHtml(value)}</option>`).join(""));
}
$("random-max").textContent = `/ ${MAX_FAULTS}`;
fields.count.max = MAX_FAULTS;
fields.count.min = MIN_FAULTS;
fields.count.placeholder = `${MIN_FAULTS}-${MAX_FAULTS}`;

const model = () => MODULE_MODELS[fields.module.value];
const detailDone = () => Boolean(fields.date.value && fields.employee.value !== "" && model() && fields.instructor.value && fields.shift.value && fields.weather.value);

function selectTab(id) {
  for (const tab of form.querySelectorAll("[role=tab]")) {
    const selected = tab.id === id;
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute("aria-controls")).hidden = !selected;
  }
}

function renderActs() {
  const module = model();
  $("module-name").textContent = MODULES[module.moduleId];
  $("acts-pick").innerHTML = module.acts.map((act, i) => {
    const count = act.items.filter((_, n) => faults.has(itemId(act, n))).length;
    const open = i === openAct;
    return `<li><button type="button" class="vrb-list-card" data-act="${i}" aria-pressed="${open}">
      <span class="vrb-list-card__title">${act.name}</span>
      <span class="vrb-list-card__meta">Not good: <b class="${count ? "is-red" : ""}">${count}</b></span></button></li>`;
  }).join("");
}

function renderOperators() {
  const act = openAct === null ? null : model().acts[openAct];
  // An act with only 1 Not-good (Observasi final) uses radio buttons. A second click on the selected one clears it.
  const type = act?.maxFaults === 1 ? "radio" : "checkbox";
  $("ops").innerHTML = act ? act.items.map(([, good, bad], n) => {
    const id = itemId(act, n);
    const hint = type === "radio" ? " (hanya 1 Not-good, klik lagi untuk menghapus)" : "";
    return `<label class="vrb-selection vrb-selection--danger op" title="Good: ${good} / Not-good: ${bad}${hint}">
      <input type="${type}" name="op-${act.actId}" data-id="${id}"${faults.has(id) ? " checked" : ""}>
      <span class="vrb-selection__label">Operator ${n + 1}</span>
      <span class="vrb-selection__text"><span class="op__good">Good: <b>${good}</b></span><span class="op__bad">Not-good: <b>${bad}</b></span></span></label>`;
  }).join("")
    : `<div class="ops__empty">${icon("list", "")}<p>Poin checksheet belum dipilih</p></div>`;
}

function update() {
  const done = detailDone();
  $("tab-setup").disabled = !model();
  $("done-detail").hidden = !done;
  $("done-setup").hidden = faults.size === 0;
  $("create-submit").disabled = !(done && faults.size > 0);
  $("create-submit").title = done && faults.size ? "" : "Lengkapi detail sesi dan pilih minimal 1 kondisi Not-good";
  if (model()) renderActs();
}

function showRandom(open) {
  $("random").hidden = !open;
  $("random-toggle").setAttribute("aria-expanded", open);
  if (open) {
    fields.count.value = faults.size >= MIN_FAULTS ? faults.size : "";
    fields.count.focus();
  }
}

function openCreate() {
  form.reset();
  faults = new Set();
  openAct = null;
  fields.date.min = isoDay(new Date());
  showRandom(false);
  selectTab("tab-detail");
  renderOperators();
  update();
  create.showModal();
}

$("create-open").addEventListener("click", openCreate);
form.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => create.close()));
form.addEventListener("input", update);
fields.module.addEventListener("change", () => {
  // Another material has other acts.
  faults = new Set();
  openAct = null;
  renderOperators();
});

form.querySelector("[role=tablist]").addEventListener("click", ({ target }) => {
  const tab = target.closest("[role=tab]");
  if (tab && !tab.disabled) selectTab(tab.id);
});

$("acts-pick").addEventListener("click", ({ target }) => {
  const button = target.closest("[data-act]");
  if (!button) return;
  openAct = Number(button.dataset.act);
  renderOperators();
  update();
});

// A radio cannot be unchecked by the browser: a click or Space on the selected radio clears it here.
const clearRadio = (input) => {
  input.checked = false;
  faults.delete(input.dataset.id);
  renderOperators();
  update();
};
// The radio that was already selected when the pointer went down on it. A click on the same radio clears it.
let pressedRadio = null;
$("ops").addEventListener("pointerdown", ({ target }) => {
  const input = target.closest(".op")?.querySelector("[type=radio]");
  pressedRadio = input?.checked ? input : null;
});
$("ops").addEventListener("click", ({ target }) => {
  if (target.type !== "radio") return;
  const clear = target === pressedRadio;
  pressedRadio = null;
  if (clear) clearRadio(target);
});
$("ops").addEventListener("keydown", (event) => {
  if (event.key !== " " || event.target.type !== "radio" || !event.target.checked) return;
  event.preventDefault();
  const { id } = event.target.dataset;
  clearRadio(event.target);
  $("ops").querySelector(`[data-id="${id}"]`).focus();
});

$("ops").addEventListener("change", ({ target }) => {
  const act = model().acts[openAct];
  if (target.checked) {
    // Observasi final: only one Not-good operator
    if (act.maxFaults === 1) act.items.forEach((_, n) => faults.delete(itemId(act, n)));
    faults.add(target.dataset.id);
  } else {
    faults.delete(target.dataset.id);
  }
  renderOperators();
  update();
});

$("random-toggle").addEventListener("click", () => showRandom(true));
$("random-apply").addEventListener("click", () => {
  const count = fields.count.valueAsNumber;
  fields.count.setCustomValidity(Number.isInteger(count) && count >= MIN_FAULTS && count <= MAX_FAULTS ? "" : `Isi angka ${MIN_FAULTS} sampai ${MAX_FAULTS}, minimal 1 per aktivitas.`);
  if (!fields.count.reportValidity()) return;
  faults = randomFaults(model(), count);
  openAct ??= 0;
  showRandom(false);
  renderOperators();
  update();
  $("random-toggle").focus();
});
fields.count.addEventListener("input", () => fields.count.setCustomValidity(""));
fields.count.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("random-apply").click();
  }
});
// Escape and a click outside close the popover first, and not the dialog.
create.addEventListener("cancel", (event) => {
  if ($("random").hidden) return;
  event.preventDefault();
  showRandom(false);
  $("random-toggle").focus();
});
create.addEventListener("click", ({ target }) => {
  if (!$("random").hidden && !target.closest(".random")) showRandom(false);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const [employee, employeeNumber] = EMPLOYEES[fields.employee.value];
  const now = new Date();
  const session = {
    id: crypto.randomUUID(),
    date: `${fields.date.value}T${now.toTimeString().slice(0, 5)}`,
    createdAt: `${isoDay(now)}T${now.toTimeString().slice(0, 5)}`,
    type: "Karyawan",
    employee,
    employeeNumber,
    instructor: fields.instructor.value,
    shift: fields.shift.value,
    weather: fields.weather.value,
    note: "",
    status: "Pending",
    score: null,
    setup: buildSetup(model(), faults),
  };
  saveSessions([...loadSessions(), session]);
  create.close();
  document.dispatchEvent(new Event("sessions:changed"));
  notify("success", `Sesi ${employee} ditambahkan dengan status Pending.`);
});
