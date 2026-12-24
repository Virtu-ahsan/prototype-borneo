// Session summary dialog: the question before a delete, and the result after a create or an edit.
// Source: Figma "[2026] VR Borneo", flow board 8081:94434 ("Hapus sesi / 1", "Tambah sesi / 12", "Edit sesi / 5").
// Styles: ui/vr-dialog.css. Needs portal.js, session-setup.js and sessions.js. session-form.js gives "Tambah sesi lain".
(() => {
  const MODES = {
    delete: { title: "Hapus sesi", art: "delete-large", text: "Anda yakin akan melakukan penghapusan<br>terhadap sesi berikut?" },
    created: { title: "Tambah sesi", art: "success-large", text: "Penambahan sesi berhasil dilakukan,<br>dan siap untuk dijalankan." },
    updated: { title: "Edit sesi", art: "success-large", text: "Perubahan sesi berhasil dilakukan,<br>dan siap untuk dijalankan." },
  };

  document.body.insertAdjacentHTML("beforeend", `
<dialog class="vrb-dialog" id="summary" aria-labelledby="summary-title" aria-describedby="summary-text">
  <form class="vrb-dialog__box" method="dialog">
    <header class="vrb-dialog__head">
      <h2 class="vrb-dialog__title" id="summary-title"></h2>
      <button class="vrb-btn vrb-btn--tertiary vrb-btn--icon-only" value="close" aria-label="Tutup">${icon("close")}</button>
    </header>
    <hr class="vrb-dialog__divider">
    <img class="vrb-dialog__art" id="summary-art" alt="">
    <p class="vrb-dialog__message" id="summary-text"></p>
    <div class="vrb-dialog__sections" id="summary-body"></div>
    <hr class="vrb-dialog__divider">
    <footer class="vrb-dialog__actions" id="summary-foot"></footer>
  </form>
</dialog>`);
  const dialog = $("summary");
  const form = dialog.querySelector("form");

  const dayTime = (iso) => `${new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} ${iso.slice(11, 16)}`;
  const section = (head, body) => `<details class="vrb-dialog__section" open><summary>${head}</summary>${body}</details>`;

  function details(s) {
    // Order of the Figma frame: two columns, left then right in each row.
    const items = [
      ["Tanggal sesi", "today", dayTime(s.date)], ["Nama karyawan", "person", s.employee],
      ["Nomor karyawan", "pin", s.employeeNumber || "-"], ["Instruktur", "instructor", s.instructor],
      ["Materi", "module-grey", MODULES[s.setup.moduleId]], ["Shift", "day", s.shift],
      ["Cuaca", s.weather === "Clear" ? "day" : "rain", s.weather], ["Catatan", "assignment", s.note || "-"],
    ];
    return section(`<span>Details</span><span class="vrb-badge vrb-badge--${s.status.toLowerCase()}">${s.status}</span>`,
      `<dl class="vrb-dialog__details">${items.map(([label, iconName, text]) =>
        `<div title="${label}"><dt>${icon(iconName, "")}<span class="visually-hidden">${label}</span></dt><dd>${escapeHtml(text)}</dd></div>`).join("")}</dl>`);
  }

  // The Not-good items of the setup, by act. The name of the act shows on its first row only.
  function setup(s) {
    const model = MODELS[s.setup.moduleId];
    if (!model) return section("<span>Pengaturan sesi</span>", '<p class="vrb-dialog__empty">Pengaturan untuk materi ini belum tersedia.</p>');
    const rows = s.setup.acts.flatMap(({ actId, findings }) => {
      const act = model.acts.find((a) => a.actId === actId);
      return findings.map(({ id }, n) => {
        const index = act.items.findIndex((_, i) => itemId(act, i) === id);
        // The item name tells apart items with the same text (for example 4 units with "memainkan klakson"). Not in the Figma frame.
        return `<li><span>${n ? "" : act.name}</span>${icon("not-good", "")}<strong>${itemLabel(act, index)}: ${act.items[index][2]}</strong></li>`;
      });
    });
    return section(`<span>Pengaturan sesi</span><span class="vrb-dialog__meta">${rows.length} kondisi \`Not-good\`</span>`,
      `<ul class="vrb-dialog__list">${rows.join("")}</ul>`);
  }

  const button = (type, value, iconName, label) => `<button class="vrb-btn vrb-btn--${type}" value="${value}">${icon(iconName)}${label}</button>`;

  // mode: delete, created or updated. Resolves with the value of the button: ok (delete), close, more or run.
  window.openSessionSummary = (session, mode) => {
    const { title, art, text } = MODES[mode];
    $("summary-title").textContent = title;
    $("summary-art").src = `${ICONS}/${art}.svg`;
    $("summary-text").innerHTML = text;
    $("summary-body").innerHTML = details(session) + setup(session);
    // Focus starts on "Tutup": for a delete, it is the safe choice.
    $("summary-foot").innerHTML = mode === "delete"
      ? `<div class="vrb-dialog__row">${button("secondary", "close", "close-dark", "Tutup")}${button("danger-solid", "ok", "delete", "Hapus sesi")}</div>`
      : `${button("primary", "more", "add", "Tambah sesi lain")}<div class="vrb-dialog__row">${button("secondary", "close", "close-dark", "Tutup")}${button("secondary", "run", "play", "Jalankan sesi sekarang")}</div>`;
    dialog.returnValue = "";
    dialog.showModal();
    $("summary-foot").querySelector("[value=close]").focus();
    return new Promise((resolve) => {
      // The answer comes from the button that submits the form, or from Escape.
      const done = (value) => {
        form.removeEventListener("submit", onSubmit);
        dialog.removeEventListener("cancel", onCancel);
        resolve(value);
      };
      const onSubmit = (event) => done(event.submitter?.value ?? "close");
      const onCancel = () => done("close");
      form.addEventListener("submit", onSubmit);
      dialog.addEventListener("cancel", onCancel);
    });
  };

  // After a create or an edit on the list: the summary, then its buttons
  window.showSessionResult = async (session, mode) => {
    const choice = await openSessionSummary(session, mode);
    if (choice === "more") openSessionForm();
    if (choice === "run") notifyMissing("Jalankan sesi");
  };

  // The question before a delete, on the list and on the detail page
  window.confirmDelete = async (session) => await openSessionSummary(session, "delete") === "ok";
})();
