// The engineering drawing of the part, seen by the same camera as the photos, so it can lie exactly on top of them.
import lines from "../data/lines.json";
import { size } from "../domain/units.js";
import { onUnit } from "./units.js";

const NS = "http://www.w3.org/2000/svg";
const make = (/** @type {string} */ tag, /** @type {Record<string,string|number>} */ a = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v));
  return n;
};
/** @param {"d"|"t"|"m"} view d: wide film, t: tall film, m: materials @param {{block?:boolean, dims?:boolean}} [has] */
export function drawing(view, { block = true, dims = true } = {}) {
  const d = lines[view];
  const svg = /** @type {SVGSVGElement} */ (
    make("svg", { viewBox: `0 0 ${d.w} ${d.h}`, class: "drawing" })
  );
  for (const name of ["block", "base", "part", "bore", "holes"]) {
    // The lower edges of the block and of the part are the same lines.
    if (name === (block ? "base" : "block")) continue;
    const g = make("g", { class: `lines ${name}` });
    for (const [group, seen, path] of d.lines)
      if (group === name)
        g.append(make("path", { d: String(path), pathLength: 1, class: seen ? "seen" : "behind" }));
    svg.append(g);
  }
  if (dims) {
    const g = make("g", { class: "dims" });
    // A phone has room for one length, above the block.
    for (const q of view === "t" ? d.dims.slice(0, 1) : d.dims) {
      const [ax, ay] = q.a;
      const [bx, by] = q.b;
      let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      if (angle > 90 || angle < -90) angle += 180;
      const a = Math.atan2(by - ay, bx - ax);
      const head = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) =>
        `M${x + s * Math.cos(a + 0.32) * 17} ${y + s * Math.sin(a + 0.32) * 17}L${x} ${y}L${x + s * Math.cos(a - 0.32) * 17} ${y + s * Math.sin(a - 0.32) * 17}`;
      const box = make("g", { class: "dim" });
      box.append(
        make("path", {
          d: `M${q.ea.map((p) => p.join(" ")).join("L")}M${q.eb.map((p) => p.join(" ")).join("L")}M${q.a.join(" ")}L${q.b.join(" ")}`,
          pathLength: 1,
          class: "seen",
        }),
        make("path", { d: head(ax, ay, 1) + head(bx, by, -1), class: "heads" }),
      );
      const t = make("text", {
        transform: `translate(${(ax + bx) / 2} ${(ay + by) / 2}) rotate(${angle.toFixed(2)}) translate(0 -12)`,
        "text-anchor": "middle",
      });
      onUnit((u) => (t.textContent = size(Number(q.text), u)));
      box.append(t);
      g.append(box);
    }
    // The size that matters most: the seat for the bearing.
    const [l] = d.bore;
    const tall = view === "t";
    const x = tall ? l[0] + 40 : l[0] - d.w * 0.075;
    const y = tall ? l[1] + 330 : l[1] - d.h * 0.2;
    const way = tall ? 1 : -1;
    const long = tall ? 150 : 130;
    const box = make("g", { class: "dim lead-line" });
    box.append(
      make("path", {
        d: `M${l[0] + 6} ${l[1] + 9 * way}L${x} ${y}h${way * long}`,
        pathLength: 1,
        class: "seen",
      }),
    );
    const t = make("text", { x: x + (way * long) / 2, y: y - 11, "text-anchor": "middle" });
    onUnit((u) => (t.textContent = `Ø${size(48, u)}`));
    box.append(t);
    g.append(box);
    svg.append(g);
  }
  return svg;
}
