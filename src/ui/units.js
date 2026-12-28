// The inch and mm switch. Every number that carries a size follows it.
import { size, sized, weight, about } from "../domain/units.js";
import { all } from "./dom.js";
import { roll } from "./feel.js";

/** @typedef {import("../domain/units.js").Unit} Unit */
/** @returns {Unit} */
const guess = () =>
  /-(US|LR|MM)\b/i.test(navigator.language) || navigator.language === "en" ? "in" : "mm";
/** @type {Unit} */
let now = guess();
try {
  const kept = localStorage.getItem("ordinate.unit");
  if (kept === "in" || kept === "mm") now = kept;
} catch {
  // Without storage the switch still works for this page.
}
/** @type {Set<(u:Unit)=>void>} */
const heard = new Set();
export const unit = () => now;
/** Runs now and at every change. @param {(u:Unit)=>void} run */
export function onUnit(run) {
  heard.add(run);
  run(now);
}
/** Fills every size inside a part of the page. @param {ParentNode} [root] */
export function fill(root = document) {
  all("[data-mm]", root).forEach((n) => {
    const mm = Number(n.dataset.mm);
    const how = n.dataset.as;
    const text =
      how === "about"
        ? `${about(mm, now)} ${now}`
        : how === "bare"
          ? size(mm, now, Number(n.dataset.p ?? 1))
          : sized(mm, now, Number(n.dataset.p ?? 1));
    if (n.textContent) roll(n, text);
    else n.textContent = text;
  });
  all("[data-cm3]", root).forEach(
    (n) => (n.textContent = weight(Number(n.dataset.cm3), Number(n.dataset.density), now)),
  );
}
export function startUnits() {
  const buttons = all("[data-unit]");
  const show = () => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === now)));
    fill();
    heard.forEach((run) => run(now));
  };
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      now = /** @type {Unit} */ (b.dataset.unit);
      try {
        localStorage.setItem("ordinate.unit", now);
      } catch {
        // See above.
      }
      show();
    }),
  );
  show();
}
