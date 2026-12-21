if (!CREATE_ENABLED) location.replace("session-list.html");

const form = document.getElementById("form");
const f = form.elements;
const options = (names) => names.map((name) => `<option>${name}</option>`).join("");
f.employee.insertAdjacentHTML("beforeend", options(EMPLOYEES.map(([name]) => name)));
f.instructor.insertAdjacentHTML("beforeend", options(INSTRUCTORS));

document.getElementById("acts").innerHTML = P5M.acts.map((act) => `
  <details class="act" open>
    <summary><span class="act__name">${act.name}</span><span data-count="${act.actId}"></span><img src="../../ui/assets/icons/expand-less.svg" alt=""></summary>
    ${act.maxFaults ? `<p class="act__hint">Maksimal ${act.maxFaults} operator Not-good. Pilihan baru menggantikan pilihan sebelumnya.</p>` : ""}
    <ol>${act.items.map((_, i) => {
      const id = itemId(act, i);
      return `<li><span>${i + 1}.</span><span>Operator ${i + 1}</span>
        <span class="switch" role="radiogroup" aria-label="${act.name}, Operator ${i + 1}">
          <label><input type="radio" name="${id}" value="good" checked><span>Good</span></label>
          <label><input type="radio" name="${id}" value="notgood"><span>Not-good</span></label>
        </span><span data-text="${id}"></span></li>`;
    }).join("")}</ol>
  </details>`).join("");

const saved = document.getElementById("saved");
const faults = () => new Set([...form.querySelectorAll('[value="notgood"]:checked')].map((input) => input.name));

function update() {
  const set = faults();
  const rows = P5M.acts.map((act) => {
    const ids = act.items.map((_, i) => itemId(act, i));
    act.items.forEach(([, good, bad], i) => {
      form.querySelector(`[data-text="${ids[i]}"]`).textContent = set.has(ids[i]) ? bad : good;
    });
    const count = ids.filter((id) => set.has(id)).length;
    form.querySelector(`[data-count="${act.actId}"]`).textContent = `${count} Not-good`;
    return `<div><dt>${act.name}</dt><dd>${count} / ${act.maxFaults ?? ids.length}</dd></div>`;
  });
  document.getElementById("summary").innerHTML = `${rows.join("")}<div><dt>Total</dt><dd>${set.size}</dd></div>`;
  document.getElementById("no-faults").hidden = set.size > 0 || saved.hasChildNodes();
  f.employeeNumber.value = EMPLOYEES.find(([name]) => name === f.employee.value)?.[1] ?? "";
}

function start() {
  const now = new Date();
  f.date.value = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  update();
}

form.addEventListener("change", ({ target }) => {
  const act = P5M.acts.find((a) => a.maxFaults === 1 && target.name.startsWith(a.actId));
  if (act && target.value === "notgood") {
    act.items.forEach((_, i) => {
      if (itemId(act, i) !== target.name) f[itemId(act, i)].value = "good";
    });
  }
  saved.replaceChildren();
  update();
});

// The reset event fires before the browser clears the fields.
form.addEventListener("reset", () => {
  saved.replaceChildren();
  setTimeout(start);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const { date, employee, employeeNumber, instructor, shift, weather, note } = Object.fromEntries(new FormData(form));
  const session = {
    id: crypto.randomUUID(), date, type: "Karyawan", employee, employeeNumber, instructor, shift, weather, note,
    status: "Pending", score: null, setup: buildSetup(P5M, faults()),
  };
  saveSessions([...loadSessions(), session]);

  const alert = document.createElement("div");
  alert.className = "vrb-alert vrb-alert--success";
  const text = document.createElement("span");
  text.append(`Sesi ${employee} tersimpan dengan status Pending. `, Object.assign(document.createElement("a"), { href: "session-list.html", textContent: "Lihat daftar sesi" }));
  alert.append(text);
  form.reset();
  saved.replaceChildren(alert);
});

start();
