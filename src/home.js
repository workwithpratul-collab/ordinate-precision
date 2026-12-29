import { startPage } from "./ui/chrome.js";
import "./styles/tools.css";
import "./styles/home.css";
import "./styles/shop.css";
import { startAfter } from "./ui/after.js";
import { need } from "./ui/dom.js";
import { startHair } from "./ui/hair.js";
import { startProbe } from "./ui/probe.js";
import { startShop } from "./ui/shop.js";
import { startTry } from "./ui/try.js";

startPage();
startShop();
startTry(need("#try"));
startHair();
startProbe(need("#probe"));
startAfter();
