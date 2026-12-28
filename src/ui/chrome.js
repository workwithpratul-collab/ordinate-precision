// What every page shares: the rail with its scale, the dock on phones, and the unit switch.
import "@fontsource-variable/saira/standard.css";
import "../styles/base.css";
import { clamp, need } from "./dom.js";
import { startMotion } from "./motion.js";
import { startUnits } from "./units.js";

const page = document.documentElement;

/** The scale along the rail: long marks at every tenth of the page. */
function ruler() {
  const svg = need(".ruler");
  const ns = "http://www.w3.org/2000/svg";
  const path = document.createElementNS(ns, "path");
  const mark = document.createElementNS(ns, "path");
  mark.classList.add("mark");
  mark.setAttribute("d", "M18-5v10L6 0z");
  svg.append(path, mark);
  const draw = () => {
    const h = innerHeight;
    let d = "";
    for (let i = 0; i <= 100; i++) {
      const y = Math.round(14 + (i / 100) * (h - 28)) + 0.5;
      const w = i % 10 === 0 ? 10 : i % 5 === 0 ? 7 : 4;
      d += `M18 ${y}h-${w}`;
    }
    path.setAttribute("d", d);
    move();
  };
  const move = () => {
    const p = clamp(scrollY / Math.max(1, page.scrollHeight - innerHeight));
    mark.setAttribute("transform", `translate(0 ${(14 + p * (innerHeight - 28)).toFixed(1)})`);
  };
  addEventListener("resize", draw);
  addEventListener("scroll", move, { passive: true });
  draw();
}

export function startPage() {
  startMotion();
  startUnits();
  ruler();
  const dock = need("[data-dock]");
  const show = () =>
    dock.classList.toggle(
      "on",
      document.body.dataset.hero === undefined || page.classList.contains("shown"),
    );
  addEventListener("shown", show);
  show();
}
