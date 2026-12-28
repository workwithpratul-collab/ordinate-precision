// A line crosses the picture as it is scrolled into view and uncovers it. Scrolling back covers it again.
import { still } from "../config.js";
import { all } from "./dom.js";
import { ScrollTrigger } from "./motion.js";

export function startWipes() {
  if (still) return;
  all(".wipe").forEach((w) => {
    const paint = (/** @type {{progress:number}} */ t) =>
      w.style.setProperty("--done", t.progress.toFixed(3));
    ScrollTrigger.create({
      trigger: w,
      start: "top 92%",
      end: "top 42%",
      scrub: true,
      onUpdate: paint,
      onRefresh: paint,
    });
  });
}
