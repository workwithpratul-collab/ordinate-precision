// How many parts go under the probe, and the sample report.
import { TOUCH } from "../data/probe.js";
import { size } from "../domain/units.js";
import { measured, PLANS } from "../domain/sampling.js";
import { all, el, need } from "./dom.js";
import { onUnit, unit } from "./units.js";

export function startReport() {
  const root = need("#lot");
  const dots = need(".lot-dots", root);
  const input = /** @type {HTMLInputElement} */ (need("input", root));
  const chips = need(".chips", root);
  let plan = 0;
  for (let i = 0; i < 400; i++) dots.append(el("i"));
  const each = all("i", dots);
  const show = () => {
    const n = Number(input.value);
    const m = measured(n, PLANS[plan].id);
    input.style.setProperty("--at", `${(n / 400) * 100}%`);
    all("button", chips).forEach((b, i) => b.setAttribute("aria-pressed", String(i === plan)));
    // Spread through the lot, the way they are picked: first, last and evenly between.
    const pick = new Set(
      Array.from({ length: m }, (_, i) => (m === 1 ? 0 : Math.round((i * (n - 1)) / (m - 1)))),
    );
    each.forEach((d, i) => (d.className = i >= n ? "" : pick.has(i) ? "in hit" : "in"));
    need(".lot-says", root).textContent = `${m} of ${n} measured. ${PLANS[plan].says}`;
    input.setAttribute("aria-valuetext", `${n} parts`);
  };
  PLANS.forEach((p, i) => {
    const b = el("button", "", p.name);
    b.type = "button";
    b.addEventListener("click", () => ((plan = i), show()));
    chips.append(b);
  });
  input.addEventListener("input", show);
  show();

  const sheet = need(".sheet");
  onUnit(() => {
    const u = unit();
    const f = (/** @type {number} */ v) => size(v, u, u === "in" ? 2 : 3);
    const t = el("table");
    const cap = el("caption", "", "Measured values, sample part");
    const head = el("tr");
    ["Size", `Wanted (${u})`, "Allowed", "Measured", ""].forEach((h) => {
      const th = el("th", h ? "" : "sr", h || "Result");
      th.scope = "col";
      head.append(th);
    });
    const body = el("tbody");
    TOUCH.forEach((q) => {
      const tr = el("tr");
      const th = el("th", "", q.name);
      th.scope = "row";
      tr.append(
        th,
        el("td", "", q.want ? `${q.mark}${f(q.want)}` : "flat"),
        el(
          "td",
          "",
          q.low ? `±${f(q.high)}` : q.want ? `0 to +${f(q.high)}` : `up to ${f(q.high)}`,
        ),
        el("td", "", f(q.got)),
        el("td", "ok", "OK"),
      );
      body.append(tr);
    });
    const th = el("thead");
    th.append(head);
    t.append(cap, th, body);
    const foot = el("dl");
    for (const [k, v] of [
      ["Part", "Sample housing, rev. A"],
      ["Material", "Aluminum 6061, batch S-0412"],
      ["Room temperature", u === "in" ? "68.4 °F" : "20.2 °C"],
      ["Measured by", "Name of the inspector"],
    ]) {
      const d = el("div");
      d.append(el("dt", "", k), el("dd", "", v));
      foot.append(d);
    }
    sheet.replaceChildren(foot, t, el("p", "small-print", "Sample report. Values are made up."));
  });
  need("[data-print]").addEventListener("click", () => {
    document.documentElement.classList.add("print-sheet");
    window.print();
    document.documentElement.classList.remove("print-sheet");
  });
}
