// The same part in five materials. One picture is cut over the last one, along a slanted edge, by scrolling or by picking a name.
import { material, MATERIALS, SAMPLE } from "../domain/materials.js";
import { weight } from "../domain/units.js";
import { ROOT, still } from "../config.js";
import { all, clamp, el, need } from "./dom.js";
import { tick } from "./feel.js";
import { drawing } from "./lines.js";
import { gsap, ScrollTrigger, travel } from "./motion.js";
import { onUnit, unit } from "./units.js";

const STEPS = ["very low", "low", "middling", "high", "very high"];
/** Five short marks, some filled. @param {number} n */
const marks = (n) => {
  const s = el("span", "marks");
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", STEPS[n - 1]);
  for (let i = 1; i <= 5; i++) s.append(el("i", i <= n ? "full" : ""));
  return s;
};
export function startMetal() {
  const root = need("#metal");
  const box = need(".metal-box", root);
  const card = need(".metal-card", root);
  const names = need(".metal-names", root);
  const tall = matchMedia("(max-width: 62rem)").matches;
  const scrolls = !tall && !still;
  root.classList.toggle("scrolls", scrolls);
  const lines = drawing("m", { block: false });
  box.append(lines);
  /** @type {(()=>void)[]} */
  const rest = [];
  const pics = MATERIALS.map((m, i) => {
    const p = el("img");
    // The first metal comes at once, the others a little later or at the first touch.
    const src = `${ROOT}mat/${m.id}.webp`;
    if (i === 0) p.src = src;
    else rest.push(() => (p.src = src));
    p.alt = `The sample housing in ${m.name}`;
    p.width = 1600;
    p.height = 1200;
    p.decoding = "async";
    p.style.zIndex = String(i + 1);
    box.append(p);
    return p;
  });
  const more = () => rest.splice(0).forEach((go) => go());
  setTimeout(more, 3400);
  for (const e of ["scroll", "pointerdown", "keydown"])
    addEventListener(e, more, { once: true, passive: true });
  const edge = el("i", "metal-edge");
  box.append(edge);
  if (!still) {
    gsap.fromTo(
      all(".seen", /** @type {any} */ (lines)),
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 0.7, stagger: { amount: 0.6 }, ease: "power2.inOut" },
    );
    gsap.fromTo(
      all(".behind, .heads, text", /** @type {any} */ (lines)),
      { opacity: 0 },
      { opacity: (_, n) => (n.classList.contains("behind") ? 0.42 : 1), duration: 0.4, delay: 0.9 },
    );
  }
  /** How far a picture has been cut across: 0 not at all, 1 fully. @param {HTMLElement} p @param {number} t */
  const cut = (p, t) => {
    const x = -16 + t * 132;
    p.style.clipPath =
      t >= 1
        ? "none"
        : t <= 0
          ? "inset(0 100% 0 0)"
          : `polygon(0 0, ${x + 14}% 0, ${x}% 100%, 0 100%)`;
    p.setAttribute("aria-hidden", String(t < 0.5));
  };
  const blade = (/** @type {number} */ t) => {
    const x = -16 + t * 132;
    edge.style.opacity = t > 0.01 && t < 0.99 ? "1" : "0";
    edge.style.clipPath = `polygon(${x + 13.7}% 0, ${x + 14.2}% 0, ${x + 0.2}% 100%, ${x - 0.3}% 100%)`;
  };
  let on = -2;
  const tell = (/** @type {number} */ i) => {
    if (i === on) return;
    on = i;
    all("button", names).forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    if (i < 0) {
      card.replaceChildren(
        el(
          "p",
          "lead",
          "This is the drawing. It is the same for all of them, and so is the cutting. The metal changes everything else.",
        ),
      );
      return;
    }
    const m = MATERIALS[i];
    const dl = el("dl");
    for (const [k, v] of /** @type {[string, string|HTMLElement][]} */ ([
      ["This part weighs", weight(SAMPLE.volume, m.density, unit())],
      ["Cost", marks(m.cost)],
      ["Time to cut", marks(m.time)],
      ["Good for", m.good],
      ["Watch for", m.watch],
    ])) {
      const d = el("div");
      const dd = el("dd");
      dd.append(v);
      d.append(el("dt", "", k), dd);
      dl.append(d);
    }
    card.replaceChildren(el("h2", "", m.name), el("p", "metal-says", m.says), dl);
    if (!still)
      card.animate(
        [
          { opacity: 0.2, transform: "translateX(-0.7rem)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 360, easing: "cubic-bezier(.22,1,.36,1)" },
      );
  };
  const n = MATERIALS.length;
  MATERIALS.forEach((m, i) => {
    const b = el("button", "", m.short);
    b.type = "button";
    b.addEventListener("click", () => {
      tick();
      root.classList.add("touched");
      if (scrolls)
        travel(root.offsetTop + (root.offsetHeight - innerHeight) * ((i + 0.86) / n), 1.2);
      else pick(i);
    });
    names.append(b);
  });
  // Scrolling: each fifth of the way cuts one more material over the last.
  const go = (/** @type {number} */ p) => {
    const at = p * n;
    pics.forEach((q, i) => cut(q, clamp((at - i - 0.12) / 0.62)));
    const k = Math.min(n - 1, Math.floor(at));
    blade(clamp((at - k - 0.12) / 0.62));
    tell(at < 0.42 ? -1 : Math.min(n - 1, Math.floor(at - 0.42)));
  };
  let shown = -1;
  let layer = n + 1;
  /** Picking on a phone, or without motion. @param {number} i */
  const pick = (i) => {
    if (i === shown) return;
    const back = i < shown;
    shown = i;
    const p = pics[i];
    p.style.zIndex = String(++layer);
    edge.style.zIndex = String(layer + 1);
    tell(i);
    if (still) return cut(p, 1);
    const t = { v: 0 };
    gsap.killTweensOf(p);
    gsap.to(t, {
      v: 1,
      duration: 0.75,
      ease: "power2.inOut",
      onUpdate: () => {
        cut(p, t.v);
        blade(t.v);
        if (back) {
          // An earlier material comes back from the other side.
          const x = 116 - t.v * 132;
          p.style.clipPath =
            t.v >= 1 ? "none" : `polygon(${x + 14}% 0, 100% 0, 100% 100%, ${x}% 100%)`;
          edge.style.clipPath = `polygon(${x + 13.7}% 0, ${x + 14.2}% 0, ${x + 0.2}% 100%, ${x - 0.3}% 100%)`;
        }
      },
    });
  };
  if (scrolls) {
    ScrollTrigger.create({
      trigger: root,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (q) => go(q.progress),
    });
    go(clamp((scrollY - root.offsetTop) / (root.offsetHeight - innerHeight)));
  } else {
    pics.forEach((p) => cut(p, 0));
    tell(-1);
    need(".metal-hint", root).textContent = "Swipe the picture, or tap a name";
    setTimeout(() => shown < 0 && pick(0), still ? 0 : 1900);
    let x = 0;
    let y = 0;
    box.addEventListener("pointerdown", (e) => ((x = e.clientX), (y = e.clientY)));
    box.addEventListener("pointerup", (e) => {
      const dx = e.clientX - x;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(e.clientY - y)) return;
      tick();
      root.classList.add("touched");
      pick((Math.max(0, shown) + (dx < 0 ? 1 : n - 1)) % n);
    });
    box.addEventListener("dragstart", (e) => e.preventDefault());
  }
  const body = need(".mats tbody");
  MATERIALS.forEach((m) => {
    const tr = el("tr");
    const th = el("th", "", m.name);
    th.scope = "row";
    const w = el("td", "mats-w");
    w.dataset.id = m.id;
    const c = el("td");
    c.append(marks(m.cost));
    const t = el("td");
    t.append(marks(m.time));
    tr.append(th, w, c, t, el("td", "", m.good));
    body.append(tr);
  });
  onUnit((u) => {
    all(".mats-w", body).forEach(
      (q) => (q.textContent = weight(SAMPLE.volume, material(q.dataset.id ?? "").density, u)),
    );
    const k = on;
    on = -2;
    tell(k === -2 ? -1 : k);
  });
}
