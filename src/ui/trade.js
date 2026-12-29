// Four trades. The drawing marks what matters to each, and its title block fills in.
import { still } from "../config.js";
import { all, el, need } from "./dom.js";
import { roll, tick } from "./feel.js";
import { drawing } from "./lines.js";

const TRADES = [
  {
    name: "Food and packaging",
    mark: "part",
    what: "Every outside face",
    text: "Bacteria hide in scratches and sharp corners. Smooth faces and round corners make a part that washes clean.",
    block: {
      Material: "Stainless 316",
      Finish: "Smooth, no steps",
      "Tight sizes": "Only where it turns",
      Papers: "Material certificate",
    },
  },
  {
    name: "Lab and medical",
    mark: "holes",
    what: "Every hole and thread",
    text: "One burr in a thread can end up in a sample. Holes are cleaned by hand and looked at under a lens.",
    block: {
      Material: "Titanium or acetal",
      Finish: "Bead blast",
      "Tight sizes": "Holes and faces",
      Papers: "Batch kept on file",
    },
  },
  {
    name: "Robots and automation",
    mark: "bore",
    what: "Seats for bearings",
    text: "A joint is only as steady as the seat its bearing sits in. That one size gets the slow last pass.",
    block: {
      Material: "Aluminum 6061",
      Finish: "Black anodize",
      "Tight sizes": "Bearing seats",
      Papers: "Measured values",
    },
  },
  {
    name: "Aircraft and space",
    mark: "pocket",
    what: "The metal that is not there",
    text: "Most of the block becomes chips. Thin walls bend while they are cut, so we take them down in small, even steps.",
    block: {
      Material: "Aluminum 7075",
      Finish: "Chem film",
      "Tight sizes": "Walls and holes",
      Papers: "First article report",
    },
  },
];
export function startTrade() {
  const root = need("#trade");
  const tabs = need(".trade-tabs", root);
  const text = need(".trade-text", root);
  const svg = drawing("m", { block: false, dims: false });
  svg.setAttribute("viewBox", "190 270 1240 830");
  need(".trade-draw", root).append(svg);
  const dl = need(".block-title", root);
  const cells = ["Trade", ...Object.keys(TRADES[0].block)].map((k) => {
    const d = el("div");
    const v = el("dd");
    d.append(el("dt", "", k), v);
    dl.append(d);
    return v;
  });
  const show = (/** @type {number} */ i) => {
    const t = TRADES[i];
    all("button", tabs).forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    svg.dataset.mark = t.mark;
    if (!still)
      svg.querySelectorAll(`.${t.mark === "pocket" ? "bore" : t.mark} .seen`).forEach((p) =>
        p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: 750,
          easing: "cubic-bezier(.6,0,.2,1)",
        }),
      );
    // The first text is in the page already.
    if (need("h2", text).textContent !== t.what)
      text.replaceChildren(el("h2", "", t.what), el("p", "", t.text));
    [t.name, ...Object.values(t.block)].forEach((v, k) => roll(cells[k], v));
  };
  TRADES.forEach((t, i) => {
    const b = el("button", "", t.name);
    b.type = "button";
    b.addEventListener("click", () => {
      tick();
      show(i);
    });
    tabs.append(b);
  });
  show(0);
}
