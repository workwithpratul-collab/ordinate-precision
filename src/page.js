// The inner pages. Each one loads only its own tool.
import { startPage } from "./ui/chrome.js";
import "./styles/tools.css";
import "./styles/pages.css";
import { need } from "./ui/dom.js";
import { startWipes } from "./ui/wipe.js";

startPage();
const at = document.body.dataset.at;
/** Loads what this page needs, and gives back how to start it. @type {Record<string, () => Promise<() => void>>} */
const tools = {
  materials: () => import("./ui/metal.js").then((m) => m.startMetal),
  machines: () => import("./ui/room.js").then((m) => m.startRoom),
  industries: () => import("./ui/trade.js").then((m) => m.startTrade),
  quote: () => import("./ui/quote.js").then((m) => m.startQuote),
  board: () => import("./ui/board.js").then((m) => m.startBoard),
  quality: () =>
    Promise.all([import("./ui/probe.js"), import("./ui/report.js")]).then(([a, b]) => () => {
      a.startProbe(need("#probe"));
      b.startReport();
    }),
};
/** Showing the page and building the tool happen in one go, before the next picture is drawn. */
const show = () => document.documentElement.classList.remove("tool");
(tools[at ?? ""]?.() ?? Promise.resolve(() => {})).then(
  (start) => (show(), start(), startWipes()),
  show,
);
