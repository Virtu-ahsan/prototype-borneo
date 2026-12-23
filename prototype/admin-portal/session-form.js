// Session form dialog: "Tambah sesi" (create) and "Edit sesi" (update).
// Create: Figma flow 8051:32890. Edit and the results: Figma flow board 8081:94434.
// Tab 1: date, material, employee, instructor, shift and weather. Tab 2: the Not-good operators of each act.
// Use: openSessionForm() to create, openSessionForm(session) to edit a Pending session.
// openSessionForm(session, { summary: false }) shows only a toast after the save (edit from the detail page).
// "Tutup" closes without a question (user decision 2026-12-23: the Figma flow has no "Buang perubahan?" step).
(() => {
  const ASSETS = "../../ui/assets/icons";
  document.body.insertAdjacentHTML("beforeend", `
<dialog class="create" id="create" aria-labelledby="create-title">
  <form class="create__box" id="create-form" novalidate>
    <header class="create__head">
      <h2 id="create-title">Tambah sesi</h2>
      <button class="vrb-btn vrb-btn--tertiary vrb-btn--icon-only" type="button" data-close aria-label="Tutup"><img class="vrb-btn__icon" src="${ASSETS}/close.svg" alt=""></button>
    </header>
    <div class="create__body">
      <div class="vrb-tabs vrb-tabs--block" role="tablist" aria-label="Langkah">
        <button class="vrb-btn vrb-btn--tertiary" type="button" role="tab" id="tab-detail" aria-controls="panel-detail" aria-selected="true">Detail sesi<img class="vrb-btn__icon" id="done-detail" src="${ASSETS}/check-dark.svg" alt="(lengkap)" hidden></button>
        <button class="vrb-btn vrb-btn--tertiary" type="button" role="tab" id="tab-setup" aria-controls="panel-setup" aria-selected="false" tabindex="-1" disabled>Pengaturan sesi<img class="vrb-btn__icon" id="done-setup" src="${ASSETS}/check-dark.svg" alt="(lengkap)" hidden></button>
      </div>
      <section class="create__panel create__panel--border create__panel--fields" id="panel-detail" role="tabpanel" aria-labelledby="tab-detail">
        <label class="vrb-select"><span class="vrb-select__label">Tanggal</span><input class="vrb-select__control" type="date" name="date" required></label>
        <label class="vrb-select"><span class="vrb-select__label">Materi</span><select class="vrb-select__control" name="module" required></select></label>
        <label class="vrb-select"><span class="vrb-select__label">Karyawan</span><select class="vrb-select__control" name="employee" required></select></label>
        <label class="vrb-select"><span class="vrb-select__label">Instruktur</span><select class="vrb-select__control" name="instructor" required></select></label>
        <label class="vrb-select"><span class="vrb-select__label">Shift</span><select class="vrb-select__control" name="shift" required></select></label>
        <label class="vrb-select"><span class="vrb-select__label">Cuaca</span><select class="vrb-select__control" name="weather" required></select></label>
      </section>
      <section class="create__panel" id="panel-setup" role="tabpanel" aria-labelledby="tab-setup" hidden>
        <div class="create__bar">
          <p>Kondisi <b>“Not good”</b> pada materi ‘<b id="module-name"></b>’</p>
          <div class="random">
            <button class="vrb-btn vrb-btn--secondary" type="button" id="random-toggle" aria-expanded="false" aria-controls="random"><img class="vrb-btn__icon" src="${ASSETS}/shuffle.svg" alt="">Acak kondisi ‘Not-good’</button>
            <div class="random__pop" id="random" hidden>
              <label class="vrb-select vrb-select--large"><span class="vrb-select__label">Kondisi not good</span><input class="vrb-select__control" type="number" name="count" step="1" inputmode="numeric"><span class="random__max" id="random-max"></span></label>
              <button class="vrb-btn vrb-btn--secondary" type="button" id="random-apply"><img class="vrb-btn__icon" src="${ASSETS}/shuffle.svg" alt="">Acak kondisi ‘Not-good’</button>
            </div>
          </div>
        </div>
        <hr>
        <div class="create__lists">
          <ul class="acts-pick" id="acts-pick" aria-label="Aktivitas"></ul>
          <div class="ops" id="ops" aria-live="polite"></div>
        </div>
      </section>
    </div>
    <footer class="create__foot">
      <button class="vrb-btn vrb-btn--secondary" type="button" data-close><img class="vrb-btn__icon" src="${ASSETS}/close-dark.svg" alt="">Tutup</button>
      <button class="vrb-btn vrb-btn--primary" type="submit" id="create-submit" disabled><img class="vrb-btn__icon" id="create-submit-icon" src="${ASSETS}/add.svg" alt=""><span id="create-submit-label">Tambahkan sesi</span></button>
    </footer>
  </form>
</dialog>`);

  const dialog = $("create");
  const form = $("create-form");
  const fields = form.elements;
  const MODULE_MODELS = { P5M };
  const MAX_FAULTS = maxFaults(P5M);
  const MIN_FAULTS = minRandomFaults(P5M);
  let editing = null; // the session in edit mode, null in create mode
  let showSummary = true; // the summary dialog after a save
  let faults = new Set();
  let openAct = null;
  let snapshot = "";

  const options = (placeholder, values) => `<option value="">${placeholder}</option>` + values.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
  const pairs = (list) => list.map((value) => [value, value]);
  fields.employee.innerHTML = options("Pilih karyawan...", EMPLOYEES.map(([name, number]) => [number, `${name} - ${number}`]));
  fields.instructor.innerHTML = options("Pilih instruktur...", pairs(INSTRUCTORS));
  fields.shift.innerHTML = options("Pilih shift...", pairs(SHIFTS));
  fields.weather.innerHTML = options("Pilih cuaca...", pairs(WEATHERS));
  $("random-max").textContent = `/ ${MAX_FAULTS}`;
  Object.assign(fields.count, { max: MAX_FAULTS, min: MIN_FAULTS, placeholder: `${MIN_FAULTS}-${MAX_FAULTS}` });

  // Create: all materials, only the ready ones can be chosen. Edit: the material is locked, because a change removes the setup.
  function renderModules() {
    fields.module.disabled = Boolean(editing);
    fields.module.title = editing ? "Materi tidak dapat diubah. Hapus sesi dan buat sesi baru untuk materi lain." : "";
    fields.module.innerHTML = editing
      ? options("", [[editing.setup.moduleId, MODULES[editing.setup.moduleId]]]).replace('<option value=""></option>', "")
      : `<option value="">Pilih materi...</option>` + Object.entries(MODULES).map(([id, name]) => MODULE_MODELS[id]
        ? `<option value="${id}">${escapeHtml(name)}</option>` : `<option disabled>${escapeHtml(name)} (belum tersedia)</option>`).join("");
  }

  // A value that is not in the list (for example an instructor who left) stays as an extra option.
  function setValue(field, value, label = value) {
    if (value && ![...field.options].some((option) => option.value === value)) field.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`);
    field.value = value ?? "";
  }

  const model = () => MODULE_MODELS[fields.module.value];
  const state = () => JSON.stringify([...["date", "module", "employee", "instructor", "shift", "weather"].map((name) => fields[name].value), [...faults].sort()]);
  const dirty = () => state() !== snapshot;
  const detailDone = () => ["date", "module", "employee", "instructor", "shift", "weather"].every((name) => fields[name].value);
  // Create needs at least 1 Not-good. Edit of a material without a model keeps its setup.
  const setupDone = () => (model() ? faults.size > 0 : Boolean(editing));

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
      return `<li><button type="button" class="vrb-list-card" data-act="${i}" aria-pressed="${i === openAct}">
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
    const setupTab = $("tab-setup");
    setupTab.disabled = !model();
    setupTab.title = model() ? "" : fields.module.value ? "Pengaturan untuk materi ini belum tersedia" : "Pilih materi dulu";
    $("done-detail").hidden = !done;
    $("done-setup").hidden = !(model() && faults.size > 0);
    const ready = done && setupDone() && (!editing || dirty());
    $("create-submit").disabled = !ready;
    $("create-submit").title = ready ? "" : editing && done && setupDone() ? "Belum ada perubahan" : "Lengkapi detail sesi dan pilih minimal 1 kondisi Not-good";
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

  function openSessionForm(session = null, { summary = true } = {}) {
    editing = session;
    showSummary = summary;
    form.reset();
    renderModules();
    $("create-title").textContent = session ? "Edit sesi" : "Tambah sesi";
    $("create-submit-label").textContent = session ? "Simpan perubahan" : "Tambahkan sesi";
    $("create-submit-icon").src = `${ASSETS}/${session ? "save" : "add"}.svg`;
    const today = isoDay(new Date());
    if (session) {
      // A Pending session can have a date in the past. Keep it allowed, but no earlier date.
      fields.date.min = session.date.slice(0, 10) < today ? session.date.slice(0, 10) : today;
      fields.date.value = session.date.slice(0, 10);
      fields.module.value = session.setup.moduleId;
      setValue(fields.employee, session.employeeNumber, `${session.employee} - ${session.employeeNumber}`);
      setValue(fields.instructor, session.instructor);
      setValue(fields.shift, session.shift);
      setValue(fields.weather, session.weather);
    } else {
      fields.date.min = today;
    }
    faults = new Set(session ? session.setup.acts.flatMap((act) => act.findings.map((finding) => finding.id)) : []);
    openAct = null;
    snapshot = state();
    showRandom(false);
    selectTab("tab-detail");
    renderOperators();
    update();
    dialog.showModal();
  }
  window.openSessionForm = openSessionForm;

  const requestClose = () => dialog.close();
  form.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", requestClose));
  // Escape closes the popover first, then the dialog.
  function onEscape(event) {
    event.preventDefault();
    if (!$("random").hidden) {
      showRandom(false);
      $("random-toggle").focus();
    } else {
      requestClose();
    }
  }
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") onEscape(event);
  });
  dialog.addEventListener("cancel", onEscape);
  dialog.addEventListener("click", ({ target }) => {
    if (!$("random").hidden && !target.closest(".random")) showRandom(false);
  });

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

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if ($("create-submit").disabled) return;
    const employee = EMPLOYEES.find(([, number]) => number === fields.employee.value);
    const details = {
      employee: employee ? employee[0] : editing.employee,
      employeeNumber: fields.employee.value,
      instructor: fields.instructor.value,
      shift: fields.shift.value,
      weather: fields.weather.value,
    };
    const now = new Date();
    const time = now.toTimeString().slice(0, 5);
    if (editing) {
      const changes = {
        ...details,
        // The time of the session stays. Only the day can change.
        date: `${fields.date.value}${editing.date.slice(10)}`,
        setup: model() ? buildSetup(model(), faults) : editing.setup,
      };
      const saved = updatePendingSession(editing.id, changes);
      dialog.close();
      document.dispatchEvent(new Event("sessions:changed"));
      if (saved && showSummary) showSessionResult(loadSessions().find((s) => s.id === editing.id), "updated");
      // The toast comes after the summary, so that it shows above it.
      toast(saved ? "success" : "danger", saved ? "Perubahan disimpan" : "Perubahan tidak disimpan: sesi ini sudah dihapus atau tidak lagi Pending.");
      return;
    }
    const session = {
      id: crypto.randomUUID(),
      date: `${fields.date.value}T${time}`,
      createdAt: `${isoDay(now)}T${time}`,
      type: "Karyawan",
      ...details,
      note: "",
      status: "Pending",
      score: null,
      setup: buildSetup(model(), faults),
    };
    saveSessions([...loadSessions(), session]);
    dialog.close();
    document.dispatchEvent(new Event("sessions:changed"));
    showSessionResult(session, "created");
    toast("success", "Sesi berhasil ditambahkan");
  });
})();
