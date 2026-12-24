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
// Toast at the top right for the result of an action (Figma Alert, Type=Snack). Messages about the page stay in #notice.
// The box is a manual popover, so it shows above an open dialog. A new toast replaces the old one.
let toastTimer;
function toast(type, text) {
  let box = $("toast");
  if (!box) {
    document.body.insertAdjacentHTML("beforeend", '<div id="toast" class="toast" popover="manual"></div>');
    box = $("toast");
  }
  box.innerHTML = `<div class="vrb-alert vrb-alert--snack vrb-alert--${type}" role="${type === "danger" ? "alert" : "status"}">${escapeHtml(text)}</div>`;
  // Show it again, so that it comes above a dialog that opened after it.
  if (box.matches(":popover-open")) box.hidePopover();
  box.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.hidePopover(), type === "danger" ? 8000 : 4000);
}
// The last query of the session list, so that the detail page goes back to the same filters, sort and page.
const LIST_QUERY = "vrb-list-query";
const listUrl = () => `session-list.html${sessionStorage.getItem(LIST_QUERY) ?? ""}`;
// A toast for the next page, for example after a delete on the detail page
const flash = (type, text) => sessionStorage.setItem("vrb-flash", JSON.stringify({ type, text }));
document.addEventListener("DOMContentLoaded", () => {
  const message = JSON.parse(sessionStorage.getItem("vrb-flash") ?? "null");
  sessionStorage.removeItem("vrb-flash");
  if (message) toast(message.type, message.text);
});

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
