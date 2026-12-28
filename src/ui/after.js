// The four steps after sending a file: a dimension line draws itself above them.
import { need } from "./dom.js";
export function startAfter() {
  const list = need(".after-list");
  new IntersectionObserver(
    (es, o) => {
      if (!es[0].isIntersecting) return;
      o.disconnect();
      list.classList.add("drawn");
    },
    { threshold: 0.35 },
  ).observe(list);
}
