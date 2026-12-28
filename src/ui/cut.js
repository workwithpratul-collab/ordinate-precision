// The opening and the film. A drawing makes itself, a small window opens on the shop and grows to fill the page,
// and then scrolling moves the cutter along its real path.
import path from "../data/path.json";
import { FRAMES, middle, stepAt, STEPS } from "../data/steps.js";
import { size } from "../domain/units.js";
import { ROOT, still } from "../config.js";
import { all, clamp, el, need } from "./dom.js";
import { tick } from "./feel.js";
import { Film, frames } from "./film.js";
import { drawing } from "./lines.js";
import { gsap, ScrollTrigger, travel } from "./motion.js";
import { onUnit, unit } from "./units.js";

const page = document.documentElement;
const phone = () => matchMedia("(max-width: 62rem)").matches;
const upright = () => matchMedia("(max-width: 62rem) and (orientation: portrait)").matches;

export function startCut() {
  const root = need("#cut");
  opening(root);
  if (phone() || still) root.classList.add("calm");
  else film(root);
}

/** @param {HTMLElement} root */
function opening(root) {
  const box = need(".cut-lines", root);
  const shop = need(".cut-shop", root);
  if (page.classList.contains("shown") || scrollY > 40) {
    page.classList.add("shown");
    box.remove();
    return;
  }
  const svg = drawing(upright() ? "t" : "d");
  box.append(svg);
  // The same lines once more in white, inside the window, so each half is easy to read on what lies behind it.
  const white = /** @type {SVGSVGElement} */ (svg.cloneNode(true));
  white.classList.add("white");
  white.querySelector(".dims")?.remove();
  need(".cut-box", shop).append(white);
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    removeEventListener("scroll", skip);
    page.classList.add("shown");
    dispatchEvent(new Event("shown"));
    try {
      sessionStorage.seen = "1";
    } catch {
      // Private windows may refuse. The drawing simply comes again.
    }
  };
  const end = () => {
    finish();
    shop.style.clipPath = "";
    box.remove();
    white.remove();
  };
  const skip = () => {
    if (scrollY < 24 || over) return;
    line.kill();
    end();
  };
  const seen = (/** @type {string} */ g) => all(`.${g} .seen`, /** @type {any} */ (svg));
  // The window starts just round the block.
  const w = { t: 0, r: 0, b: 0, l: 0 };
  const cut = () => (shop.style.clipPath = `inset(${w.t}px ${w.r}px ${w.b}px ${w.l}px)`);
  const place = () => {
    const s = shop.getBoundingClientRect();
    const b = /** @type {SVGGElement} */ (svg.querySelector(".block")).getBoundingClientRect();
    const pad = b.width * 0.035;
    Object.assign(w, {
      t: b.top - s.top - pad,
      r: Math.max(0, s.right - b.right - pad),
      b: Math.max(0, s.bottom - b.bottom - pad),
      l: Math.max(0, b.left - s.left - pad),
    });
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  };
  gsap.set(shop, { autoAlpha: 0 });
  const line = gsap.timeline({ onComplete: end });
  const draw = (/** @type {string} */ g, /** @type {number} */ at, /** @type {number} */ time) =>
    line.fromTo(
      seen(g),
      { strokeDashoffset: 1 },
      {
        strokeDashoffset: 0,
        duration: time,
        stagger: { amount: time * 0.5 },
        ease: "power2.inOut",
      },
      at,
    );
  draw("block", 0.1, 0.55);
  draw("part", 0.5, 0.75);
  draw("bore", 0.85, 0.6);
  draw("holes", 1.1, 0.4);
  line.fromTo(
    all(".behind", /** @type {any} */ (svg)),
    { opacity: 0 },
    { opacity: 1, duration: 0.4 },
    1.05,
  );
  draw("dims", 1.15, 0.5);
  line.fromTo(
    all(".heads, text", /** @type {any} */ (svg)),
    { opacity: 0 },
    { opacity: 1, duration: 0.25, stagger: 0.05 },
    1.5,
  );
  // The metal appears in a small window, under the lines that describe it.
  line.add(() => {
    place();
    const mid = {
      t: w.t + (shop.clientHeight - w.t - w.b) / 2,
      b: w.b + (shop.clientHeight - w.t - w.b) / 2,
    };
    const goal = { ...w };
    Object.assign(w, mid);
    cut();
    gsap.set(shop, { autoAlpha: 1 });
    gsap.to(w, { ...goal, duration: 0.5, ease: "power3.inOut", onUpdate: cut });
  }, 2.15);
  line.add(() => {
    gsap.to(w, { t: 0, r: 0, b: 0, l: 0, duration: 0.95, ease: "expo.inOut", onUpdate: cut });
  }, 2.95);
  line.to(white, { opacity: 0, duration: 0.55, ease: "none" }, 3.45);
  line.add(finish, 3.75);
  line.to({}, { duration: 0.35 }, 3.75);
  addEventListener("scroll", skip, { passive: true });
  // A picture that is still on its way must not leave a hole.
  const img = /** @type {HTMLImageElement} */ (need("img", shop));
  if (!img.complete) {
    line.pause(0.02);
    const go = () => line.play();
    img.addEventListener("load", go, { once: true });
    img.addEventListener("error", go, { once: true });
    setTimeout(go, 2500);
  }
}

/** Fills the small display with the place of the cutter. @param {HTMLElement} box */
function display(box) {
  const cells = all("dd", box);
  const tool = need(".dro-tool", box);
  let at = 0;
  const write = () => {
    const [x, y, z, op] = path.rows[at];
    [x, y, z].forEach(
      (v, i) => (cells[i].textContent = (v < 0 ? "−" : "") + size(Math.abs(v), unit())),
    );
    tool.textContent = op < 0 ? "Cutter away" : path.tools[op];
  };
  onUnit(write);
  return (/** @type {number} */ f) => {
    at = f;
    write();
  };
}

/** @param {HTMLElement} root */
function film(root) {
  const canvas = /** @type {HTMLCanvasElement} */ (need(".cut-film", root));
  const roll = new Film(canvas, frames(`${ROOT}film/w/`, FRAMES));
  if (page.classList.contains("shown")) roll.load();
  else addEventListener("shown", () => roll.load(), { once: true });
  const title = need(".cut-title", root);
  const panel = need(".cut-dro", root);
  const say = need(".cut-say", root);
  const list = need(".cut-list", root);
  const show = display(need(".dro", root));
  const A = 0.05;
  const Z = 0.965;
  const place = (/** @type {number} */ f) =>
    root.offsetTop + (root.offsetHeight - innerHeight) * (A + (f / (FRAMES - 1)) * (Z - A));
  STEPS.forEach((s, i) => {
    const li = el("li");
    const b = el("button", "", s.tab);
    b.type = "button";
    b.addEventListener("click", () => travel(place(middle(i)), 1.6));
    li.append(b);
    list.append(li);
  });
  const rows = all("li", list);
  let now = -1;
  const go = (/** @type {number} */ p) => {
    const out = clamp(p / 0.055);
    title.style.opacity = String(1 - out * 1.2);
    title.style.transform = `translateY(${-out * 6}vh)`;
    title.inert = out > 0.6;
    const t = clamp((p - A) / (Z - A));
    canvas.style.opacity = p > 0.002 ? "1" : "0";
    roll.go(t);
    const f = Math.round(t * (FRAMES - 1));
    show(f);
    root.classList.toggle("working", p > 0.05);
    panel.inert = p < 0.05;
    const k = stepAt(f);
    const share = (f - STEPS[k].from) / ((STEPS[k + 1]?.from ?? FRAMES - 1) - STEPS[k].from);
    rows[k].style.setProperty("--done", share.toFixed(3));
    if (k === now) return;
    now = k;
    say.textContent = STEPS[k].say;
    say.getAnimations().forEach((a) => a.cancel());
    say.animate(
      [
        { opacity: 0, transform: "translateX(-0.8em)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" },
    );
    rows.forEach((li, i) => {
      li.classList.toggle("done", i < k);
      li.classList.toggle("on", i === k);
      if (i !== k) li.style.setProperty("--done", i < k ? "1" : "0");
      const b = need("button", li);
      if (i === k) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
  };
  ScrollTrigger.create({
    trigger: root,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (q) => go(q.progress),
  });
  go(0);
  need(".cut-skip", root).addEventListener("click", (e) => {
    e.preventDefault();
    travel(need("#try"));
  });
}

/** On a phone the film plays by itself once, and each part of the work can be tapped. */
export function startMill() {
  const root = need("#mill");
  if (!phone() && !still) return root.remove();
  const video = /** @type {HTMLVideoElement} */ (need("video", root));
  const say = need(".mill-say", root);
  const tabs = need(".mill-tabs", root);
  const src = `${ROOT}film/mill-t.mp4`;
  let stop = Infinity;
  let on = -1;
  const mark = (/** @type {number} */ k) => {
    if (k === on) return;
    on = k;
    say.textContent = STEPS[k].say;
    all("button", tabs).forEach((b, i) => b.setAttribute("aria-pressed", String(i === k)));
  };
  STEPS.forEach((s, i) => {
    const b = el("button", "", s.tab);
    b.type = "button";
    b.addEventListener("click", async () => {
      tick();
      // The choice holds from the tap on, even while the film is still arriving.
      mark(i);
      const end = ((STEPS[i + 1]?.from ?? FRAMES) - 1) / FRAMES;
      stop = end;
      if (!video.src) video.src = src;
      if (video.readyState < 1)
        await new Promise((ok) => video.addEventListener("loadedmetadata", ok, { once: true }));
      if (stop !== end) return;
      video.currentTime = (still ? end : s.from / FRAMES) * video.duration;
      if (!still) video.play().catch(() => {});
    });
    tabs.append(b);
  });
  const at = () => video.currentTime / (video.duration || Infinity);
  let watching = false;
  /** Runs while the film plays. The length may not be known yet when it starts. */
  const follow = () => {
    watching = !video.paused;
    if (!watching) return;
    if (stop === Infinity) mark(stepAt(at() * FRAMES));
    else if (at() >= stop && !video.seeking) video.pause();
    requestAnimationFrame(follow);
  };
  video.addEventListener("play", () => watching || follow());
  mark(0);
  // It waits while it is out of sight, and goes on from the same place.
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) video.pause();
      else if (!still && !video.ended && at() < stop) {
        if (!video.src) video.src = src;
        video.play().catch(() => {});
      }
    },
    { threshold: 0.5 },
  ).observe(video);
}
