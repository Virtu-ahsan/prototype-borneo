// Shared by all portal screens: small helpers and the navbar. Set the active item with <body data-nav="...">.
const ICONS = "../../ui/assets/icons";
const $ = (id) => document.getElementById(id);
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (name, cls = "vrb-btn__icon") => `<img class="${cls}" src="${ICONS}/${name}.svg" alt="">`;

// The page needs <div id="notice" role="status">.
function notify(type, text) {
  $("notice").innerHTML = `<div class="vrb-alert vrb-alert--${type}">${escapeHtml(text)}</div>`;
  $("notice").scrollIntoView({ block: "nearest" });
}
const notifyMissing = (screen) => notify("info", `Layar "${screen}" belum tersedia di prototype ini.`);
// A message for the next page, for example after a delete on the detail page
const flash = (type, text) => sessionStorage.setItem("vrb-flash", JSON.stringify({ type, text }));
document.addEventListener("DOMContentLoaded", () => {
  const message = JSON.parse(sessionStorage.getItem("vrb-flash") ?? "null");
  sessionStorage.removeItem("vrb-flash");
  if (message && $("notice")) notify(message.type, message.text);
});

// One confirmation dialog for all pages. Resolves true when the user confirms. Focus starts on "Batal", the safe choice.
function askConfirm({ title, text, confirmLabel }) {
  let box = $("confirm");
  if (!box) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="confirm" aria-labelledby="confirm-title" aria-describedby="confirm-text">
      <form class="vrb-card" method="dialog">
        <h2 class="vrb-card__title" id="confirm-title"></h2>
        <p id="confirm-text"></p>
        <div class="vrb-card__actions">
          <button class="vrb-btn vrb-btn--tertiary" value="cancel" autofocus>Batal</button>
          <button class="vrb-btn vrb-btn--danger" value="ok" id="confirm-ok"></button>
        </div>
      </form>
    </dialog>`);
    box = $("confirm");
  }
  $("confirm-title").textContent = title;
  $("confirm-text").textContent = text;
  $("confirm-ok").textContent = confirmLabel;
  box.returnValue = "";
  box.showModal();
  // The answer comes from the button that submits the form, or from Escape. Not from the close event, which can come late.
  const answer = box.querySelector("form");
  return new Promise((resolve) => {
    const done = (value) => {
      answer.removeEventListener("submit", onSubmit);
      box.removeEventListener("cancel", onCancel);
      resolve(value);
    };
    const onSubmit = (event) => done(event.submitter?.value === "ok");
    const onCancel = () => done(false);
    answer.addEventListener("submit", onSubmit);
    box.addEventListener("cancel", onCancel);
  });
}

// Elements with data-missing="<screen name>" open a screen that does not exist yet.
document.addEventListener("click", (event) => {
  const element = event.target.closest("[data-missing]");
  if (!element) return;
  event.preventDefault();
  notifyMissing(element.dataset.missing);
});

const NAV = [["dashboard", "Dashboard", "#"], ["employees", "Daftar karyawan", "#"], ["session", "Sesi virtual", "session-list.html"], ["user-setting", "User setting", "#"]];

document.body.insertAdjacentHTML("afterbegin", `
<nav class="vrb-navbar" aria-label="Menu utama">
  <div class="vrb-navbar__brand"><img class="vrb-navbar__logo" src="../../ui/assets/logokpp.png" alt="KPP Mining"></div>
  <button class="vrb-navbar__handle" type="button" aria-label="Ciutkan menu" aria-expanded="true"><img src="${ICONS}/chevron-left.svg" alt=""></button>
  <ul class="vrb-navbar__list">${NAV.map(([id, label, href]) => `
    <li><a class="vrb-nav" href="${href}"${id === document.body.dataset.nav ? ' aria-current="page"' : ""}><span class="vrb-nav__item"><img class="vrb-nav__icon" src="${ICONS}/nav-${id}.svg" alt=""><span class="vrb-nav__label">${label}</span></span><span class="vrb-nav__indicator"></span></a></li>`).join("")}
  </ul>
  <button class="vrb-btn vrb-btn--secondary vrb-btn--icon-right vrb-navbar__logout" type="button"><img class="vrb-btn__icon" src="${ICONS}/logout.svg" alt="">Log out</button>
</nav>`);

document.querySelector(".vrb-navbar__handle").addEventListener("click", ({ currentTarget }) => {
  const collapsed = currentTarget.closest(".vrb-navbar").classList.toggle("vrb-navbar--collapsed");
  currentTarget.setAttribute("aria-expanded", !collapsed);
  currentTarget.setAttribute("aria-label", collapsed ? "Buka menu" : "Ciutkan menu");
});
