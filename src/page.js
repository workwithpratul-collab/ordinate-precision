// The inner pages. Each one loads only its own tool.
import { startPage } from "./ui/chrome.js";
import "./styles/tools.css";
import "./styles/pages.css";
import { need } from "./ui/dom.js";

startPage();
const at = document.body.dataset.at;
if (at === "materials") import("./ui/metal.js").then((m) => m.startMetal());
if (at === "machines") import("./ui/room.js").then((m) => m.startRoom());
if (at === "industries") import("./ui/trade.js").then((m) => m.startTrade());
if (at === "quote") import("./ui/quote.js").then((m) => m.startQuote());
if (at === "board") import("./ui/board.js").then((m) => m.startBoard());
if (at === "quality") {
  import("./ui/probe.js").then((m) => m.startProbe(need("#probe")));
  import("./ui/report.js").then((m) => m.startReport());
}
