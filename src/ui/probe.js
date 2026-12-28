// The measuring film: pick a size and the ruby tip travels there, then the number is written.
import { SHOTS, TOUCH } from "../data/probe.js";
import { size } from "../domain/units.js";
import { ROOT, still } from "../config.js";
import { all, clamp, el, near, need } from "./dom.js";
import { tick } from "./feel.js";
import { Film, frames } from "./film.js";
import { gsap } from "./motion.js";
import { onUnit } from "./units.js";

/** @param {HTMLElement} root */
export function startProbe(root) {
  const canvas = /** @type {HTMLCanvasElement} */ (need("canvas", root));
  const tall = matchMedia("(max-width: 62rem)").matches;
  const film = new Film(canvas, frames(`${ROOT}film/${tall ? "pt" : "pw"}/`, SHOTS), {
    x: 1,
    y: 0.5,
  });
  const list = need(".probe-list", root);
  TOUCH.forEach((t, i) => {
    const li = el("li");
    const b = el("button");
    b.type = "button";
    const scale = el("span", "probe-scale");
    scale.append(el("i"));
    scale.style.setProperty(
      "--p",
      String(clamp((t.got - t.want - t.low) / (t.high - t.low), 0.03, 0.97)),
    );
    b.append(
      el("span", "probe-name", t.name),
      el("span", "probe-got"),
      el("span", "probe-want"),
      scale,
    );
    b.addEventListener("click", () => go(i, true));
    li.append(b);
    list.append(li);
  });
  const rows = all("li", list);
  onUnit((u) =>
    rows.forEach((li, i) => {
      const t = TOUCH[i];
      const n = (/** @type {number} */ v) => size(v, u, u === "in" ? 2 : 3);
      need(".probe-got", li).textContent = `${t.mark}${n(t.got)}`;
      need(".probe-want", li).textContent = t.want
        ? `allowed ${n(t.want + t.low)} to ${n(t.want + t.high)}`
        : `allowed up to ${n(t.high)}`;
    }),
  );
  const at = { f: 0 };
  let loaded = false;
  /** @param {number} i @param {boolean} [said] */
  function go(i, said = false) {
    if (said) tick();
    const t = TOUCH[i];
    rows.forEach((li, k) => {
      li.classList.toggle("on", k === i);
      need("button", li).setAttribute("aria-pressed", String(k === i));
    });
    const li = rows[i];
    const time = still ? 0 : clamp(Math.abs(t.frame - at.f) * 0.042, 0.5, 2.1);
    gsap.to(at, {
      f: t.frame,
      duration: time,
      ease: "power1.inOut",
      overwrite: true,
      onUpdate: () => film.go(at.f / (SHOTS - 1)),
      onComplete: () => {
        li.classList.add("read");
        root.dataset.at = t.id;
      },
    });
  }
  near(root, () => {
    loaded = true;
    film.load();
  });
  // The first size is measured as soon as the part is in view.
  new IntersectionObserver(
    (es, o) => {
      if (!es[0].isIntersecting || !loaded) return;
      o.disconnect();
      if (still) rows.forEach((li) => li.classList.add("read"));
      go(0);
    },
    { threshold: [0.35, 0.6] },
  ).observe(canvas);
}
