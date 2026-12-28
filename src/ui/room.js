// Part size against machine size, drawn to one scale.
import { about, size } from "../domain/units.js";
import { fits, MACHINES, verdict } from "../domain/machines.js";
import { SAMPLE } from "../domain/materials.js";
import { keptPart } from "../data/part.js";
import { all, el, need } from "./dom.js";
import { gsap } from "./motion.js";
import { onUnit, unit } from "./units.js";
import { still } from "../config.js";

const NS = "http://www.w3.org/2000/svg";
const C = Math.cos(Math.PI / 6);
/** Seen from a corner, as in a drawing. @param {number} x @param {number} y @param {number} z */
const iso = (x, y, z) => [(x - y) * C, (x + y) * 0.42 - z];
/** @param {number[]} s @param {boolean} [mid] */
function box([w, d, h], mid = false) {
  const ox = mid ? -w / 2 : 0;
  const oy = mid ? -d / 2 : 0;
  const p = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
    iso(ox + x * w, oy + y * d, z * h)
      .map((v) => v.toFixed(1))
      .join(" ");
  return {
    behind: `M${p(0, 0, 0)}L${p(1, 0, 0)}M${p(0, 0, 0)}L${p(0, 1, 0)}M${p(0, 0, 0)}L${p(0, 0, 1)}`,
    seen: `M${p(1, 0, 0)}L${p(1, 1, 0)}L${p(0, 1, 0)}M${p(0, 0, 1)}L${p(1, 0, 1)}L${p(1, 1, 1)}L${p(0, 1, 1)}ZM${p(1, 0, 0)}L${p(1, 0, 1)}M${p(1, 1, 0)}L${p(1, 1, 1)}M${p(0, 1, 0)}L${p(0, 1, 1)}`,
    top: `M${p(0, 0, 1)}L${p(1, 0, 1)}L${p(1, 1, 1)}L${p(0, 1, 1)}Z`,
    left: `M${p(0, 1, 0)}L${p(1, 1, 0)}L${p(1, 1, 1)}L${p(0, 1, 1)}Z`,
    right: `M${p(1, 0, 0)}L${p(1, 1, 0)}L${p(1, 1, 1)}L${p(1, 0, 1)}Z`,
  };
}
export function startRoom() {
  const root = need("#room");
  const kept = keptPart();
  const part = (kept ?? SAMPLE).size.map((v) => Math.max(5, Math.min(1200, v)));
  let on = 0;
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(NS, "svg"));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "-660 -470 1320 1130");
  const path = (/** @type {string} */ c) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("class", c);
    svg.append(p);
    return p;
  };
  const shape = {
    behind: path("room-behind"),
    top: path("part-top"),
    left: path("part-left"),
    right: path("part-right"),
    seen: path("room-seen"),
  };
  need(".room-draw", root).append(svg);
  const now = { m: [...MACHINES[0].max], p: [...part] };
  const paint = () => {
    const m = box(now.m, true);
    shape.behind.setAttribute("d", m.behind);
    shape.seen.setAttribute("d", m.seen);
    const p = box(now.p, true);
    for (const k of /** @type {const} */ (["top", "left", "right"]))
      shape[k].setAttribute("d", p[k]);
    const w = Math.max((now.m[0] + now.m[1]) * C, (now.p[0] + now.p[1]) * C) * 1.1;
    const h =
      Math.max((now.m[0] + now.m[1]) * 0.42 + now.m[2], (now.p[0] + now.p[1]) * 0.42 + now.p[2]) *
      1.12;
    const low = Math.max(now.m[0] + now.m[1], now.p[0] + now.p[1]) * 0.21 * 1.12;
    svg.setAttribute("viewBox", `${-w / 2} ${low - h} ${w} ${h}`);
    svg.style.setProperty("--w", String(w / 900));
  };
  /** The part turned so it goes in the way it fits best. */
  const best = () => {
    const order = (/** @type {number[]} */ s) => [0, 1, 2].sort((a, b) => s[b] - s[a]);
    const mo = order(MACHINES[on].max);
    const po = [...part].sort((a, b) => b - a);
    const out = [0, 0, 0];
    mo.forEach((k, i) => (out[k] = po[i]));
    return out;
  };
  const move = () => {
    const to = { m: MACHINES[on].max, p: best() };
    const time = still ? 0 : 0.55;
    gsap.to(now.m, {
      0: to.m[0],
      1: to.m[1],
      2: to.m[2],
      duration: time,
      ease: "power3.inOut",
      overwrite: true,
      onUpdate: paint,
    });
    gsap.to(now.p, {
      0: to.p[0],
      1: to.p[1],
      2: to.p[2],
      duration: time * 0.7,
      ease: "power3.out",
      overwrite: true,
      onUpdate: paint,
    });
  };
  const tabs = need(".room-tabs", root);
  const card = need(".room-card", root);
  const says = need(".room-says", root);
  const show = () => {
    const v = verdict(part);
    says.textContent = v.text;
    MACHINES.forEach((m, i) => {
      const b = all("button", tabs)[i];
      const ok = fits(part, m);
      b.setAttribute("aria-pressed", String(i === on));
      b.classList.toggle("no", !ok);
      need(".state", b).textContent = ok
        ? "Fits"
        : m.round && part.every((q, k) => q <= [...m.max].sort((x, y) => y - x)[k])
          ? "Round parts only"
          : "Does not fit";
    });
    const m = MACHINES[on];
    const u = unit();
    root.classList.toggle("too-big", !fits(part, m));
    card.replaceChildren(el("p", "", m.why));
    const dl = el("dl", "num");
    for (const [k, q] of [
      ["Largest part", `${m.max.map((x) => about(x, u)).join(" × ")} ${u}`],
      ["Holds sizes to", `±${size(m.tight, u, u === "in" ? 2 : 3)} ${u}`],
      ["Usual work", m.makes],
      ["In the shop", String(m.count)],
    ]) {
      const d = el("div");
      d.append(el("dt", "", k), el("dd", "", q));
      dl.append(d);
    }
    card.append(dl);
    move();
  };
  MACHINES.forEach((m, i) => {
    const b = el("button");
    b.type = "button";
    b.append(el("b", "", m.name), el("span", "state"));
    b.addEventListener("click", () => {
      on = i;
      show();
    });
    tabs.append(b);
  });
  const sizes = need(".room-sizes", root);
  ["Long", "Wide", "High"].forEach((t, i) => {
    const d = el("div");
    const l = el("label", "", t);
    const r = el("input");
    r.type = "range";
    r.id = `room-${i}`;
    r.min = "0";
    r.max = "100";
    r.step = "0.5";
    l.htmlFor = r.id;
    // Small parts are more common, so the first half of the slider is for them.
    r.value = String(100 * Math.pow((part[i] - 5) / 1195, 1 / 2.2));
    const o = el("output");
    o.setAttribute("for", r.id);
    const write = () => {
      o.textContent = `${size(part[i], unit())} ${unit()}`;
      r.setAttribute("aria-valuetext", o.textContent);
    };
    r.addEventListener("input", () => {
      part[i] = Math.round(5 + 1195 * Math.pow(Number(r.value) / 100, 2.2));
      write();
      show();
    });
    onUnit(write);
    d.append(l, o, r);
    sizes.append(d);
  });
  if (kept && !kept.sample)
    says.before(el("p", "small-print", `Set to ${kept.name}, the part you opened.`));
  paint();
  onUnit(show);
}
