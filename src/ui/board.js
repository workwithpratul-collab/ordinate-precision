// The office side: every request, how much of the promise is left, what is missing, and the price that goes out.
import { material, MATERIALS } from "../domain/materials.js";
import { left, missing, PROMISE, STAGES, toPrice, winRate } from "../domain/quotes.js";
import { size, weight } from "../domain/units.js";
import { verdict } from "../domain/machines.js";
import { clearQuotes, readQuotes, saveQuotes } from "../data/store.js";
import { clamp, el, need } from "./dom.js";
import { roll, tick } from "./feel.js";
import { onUnit, unit } from "./units.js";
import { finishName } from "./quote.js";

const money = (/** @type {number} */ n) => `$${Math.round(n).toLocaleString("en-US")}`;
/** @typedef {import("../domain/quotes.js").Quote} Quote */

export function startBoard() {
  const root = need("#board");
  let list = readQuotes();
  let open = location.hash.slice(1);
  const first = () => toPrice(list, Date.now())[0]?.id ?? list[0]?.id ?? "";
  if (!list.some((q) => q.id === open)) open = first();
  const narrow = () => matchMedia("(max-width: 62rem)").matches;
  /** On a phone the address says which job is open, so going back shows the list again. */
  const turn = () => {
    const id = location.hash.slice(1);
    const known = list.some((q) => q.id === id);
    root.classList.toggle("reading", known);
    if (known) open = id;
  };
  /** @param {string} id @param {Partial<Quote>} change */
  const edit = (id, change) => {
    list = list.map((q) => (q.id === id ? { ...q, ...change } : q));
    saveQuotes(list);
    draw();
  };
  /** @param {Quote} q */
  const card = (q) => {
    const li = el("li");
    const b = el("button", "req");
    b.type = "button";
    b.dataset.id = q.id;
    b.setAttribute("aria-current", String(q.id === open));
    b.append(el("span", "req-no", String(q.no)), el("b", "", q.part));
    b.append(el("span", "req-who", `${q.qty} pcs, ${q.firm || q.who}`));
    if (q.stage === "new") {
      const t = left(q, Date.now());
      const s = el("span", `req-time${t.late ? " late" : t.hours < 6 ? " soon" : ""}`, t.text);
      const bar = el("i", "req-bar");
      bar.style.setProperty("--p", String(clamp(t.hours / PROMISE)));
      b.append(s, bar);
    } else b.append(el("span", "req-time", STAGES.find((s) => s[0] === q.stage)?.[1] ?? ""));
    b.addEventListener("click", () => {
      if (narrow()) return void (location.hash = q.id);
      open = q.id;
      draw();
      need(".job", root).focus({ preventScroll: true });
    });
    li.append(b);
    return li;
  };
  function draw() {
    const now = Date.now();
    const top = toPrice(list, now);
    need('[data-list="new"]', root).replaceChildren(
      ...(top.length
        ? top.map(card)
        : [el("li", "empty", "Nothing waits for a price. New requests land here.")]),
    );
    const order = STAGES.map((s) => s[0]);
    need('[data-list="rest"]', root).replaceChildren(
      ...list
        .filter((q) => q.stage !== "new")
        .sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage))
        .map(card),
    );
    const box = need(".board-count", root);
    const rows = [
      ["Waiting for a price", String(top.length)],
      [
        "Quoted and open",
        money(list.filter((q) => q.stage === "sent").reduce((s, q) => s + (q.price ?? 0), 0)),
      ],
      ["Won, of those decided", `${winRate(list)}%`],
    ];
    if (!box.childElementCount)
      rows.forEach(([k]) => {
        const d = el("div");
        d.append(el("dt", "", k), el("dd"));
        box.append(d);
      });
    [...box.querySelectorAll("dd")].forEach((d, i) => roll(d, rows[i][1]));
    job();
  }
  function job() {
    const box = need(".job", root);
    const q = list.find((x) => x.id === open);
    if (!q) return box.replaceChildren(el("p", "empty", "Pick a request to open it."));
    const u = unit();
    const head = el("header");
    const t = el("div");
    t.append(
      el("p", "quiet num", `Job ${q.no}`),
      el("h2", "", q.part),
      el("p", "", [q.who, q.firm].filter(Boolean).join(", ")),
    );
    head.append(t);
    if (q.picture) {
      const i = el("img");
      i.src = q.picture;
      i.alt = `Picture of ${q.part}`;
      i.width = 480;
      i.height = 360;
      head.append(i);
    }
    const m = MATERIALS.find((x) => x.id === q.material);
    const dl = el("dl", "facts num");
    for (const [k, v] of [
      ["Quantity", String(q.qty || "Not said")],
      ["Material", m?.name ?? "Asked us to suggest"],
      ["Finish", finishName(q.finish)],
      [
        "Size",
        q.size.length ? `${q.size.map((x) => size(x, u)).join(" × ")} ${u}` : "No 3D file yet",
      ],
      [
        "One part weighs",
        q.volume && m ? weight(q.volume, material(q.material).density, u) : "Unknown",
      ],
      ["Needed in", q.need || "Not said"],
    ]) {
      const d = el("div");
      d.append(el("dt", "", k), el("dd", "", v));
      dl.append(d);
    }
    const back = el("button", "link job-back", "All requests");
    back.type = "button";
    back.addEventListener("click", () => (location.hash = ""));
    box.replaceChildren(back, head, dl);
    if (q.words) box.append(el("p", "job-words", `“${q.words}”`));
    if (q.size.length) box.append(el("p", "", verdict(q.size).text));
    const gaps = missing(q);
    if (gaps.length && (q.stage === "new" || q.stage === "ask")) {
      const a = el("div", "gaps");
      a.append(el("h3", "", "Ask these in one email"));
      const ul = el("ul", "ticks");
      gaps.forEach((g) => ul.append(el("li", "", g)));
      const text = `Hello ${q.who.replace("Sample: ", "").split(" ")[0]},\n\nBefore we price ${q.part}, could you tell us:\n${gaps.map((g) => `- ${g}`).join("\n")}\n\nThank you.`;
      const write = el("a", "button", "Write the email");
      write.href = `mailto:${encodeURIComponent(q.email)}?subject=${encodeURIComponent(`Job ${q.no}: ${q.part}`)}&body=${encodeURIComponent(text)}`;
      a.append(ul, write);
      if (q.stage === "new") {
        const wait = el("button", "link", "Mark as asked");
        wait.type = "button";
        wait.addEventListener("click", () => edit(q.id, { stage: "ask" }));
        a.append(wait);
      }
      box.append(a);
    }
    if (q.stage === "new" || q.stage === "ask") {
      const f = el("form", "price");
      const mk = (
        /** @type {string} */ id,
        /** @type {string} */ label,
        /** @type {string} */ v,
      ) => {
        const d = el("div", "field");
        const l = el("label", "", label);
        const i = el("input");
        l.htmlFor = i.id = id;
        i.inputMode = "numeric";
        i.value = v;
        i.autocomplete = "off";
        d.append(l, i);
        f.append(d);
        return i;
      };
      const p = mk("p-price", "Total price in dollars", "");
      const d = mk("p-days", "Working days", "");
      const send = el("button", "button", "Mark as quoted");
      f.append(send);
      const err = el("p", "wrong", "Please fill in a price and a number of days.");
      err.hidden = true;
      f.append(err);
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        const price = Number(p.value.replace(/[^\d.]/g, ""));
        const days = Number(d.value.replace(/\D/g, ""));
        err.hidden = price > 0 && days > 0;
        if (!err.hidden) return (price > 0 ? d : p).focus();
        tick();
        edit(q.id, { stage: "sent", price, days, sentAt: Date.now() });
      });
      box.append(f);
    } else {
      const s = el("dl", "facts num");
      for (const [k, v] of [
        ["Quoted", money(q.price ?? 0)],
        ["Each", money((q.price ?? 0) / (q.qty || 1))],
        ["Working days", String(q.days ?? "")],
      ]) {
        const d = el("div");
        d.append(el("dt", "", k), el("dd", "", v));
        s.append(d);
      }
      box.append(s);
    }
    if (q.stage === "sent") {
      const r = el("div", "q-row");
      const y = el("button", "button", "Won, put it on the machines");
      const n = el("button", "link", "Not this time");
      y.type = n.type = "button";
      y.addEventListener("click", () => edit(q.id, { stage: "won" }));
      n.addEventListener("click", () => edit(q.id, { stage: "lost" }));
      r.append(y, n);
      box.append(r);
    }
  }
  need(".board-reset", root).addEventListener("click", () => {
    clearQuotes();
    list = readQuotes();
    open = first();
    draw();
  });
  turn();
  onUnit(draw);
  addEventListener("hashchange", () => {
    const was = open;
    turn();
    draw();
    if (!narrow()) return;
    scrollTo({ top: 0, behavior: "instant" });
    if (root.classList.contains("reading")) need(".job", root).focus({ preventScroll: true });
    else root.querySelector(`[data-id="${was}"]`)?.scrollIntoView({ block: "center" });
  });
  setInterval(() => {
    if (!root.contains(document.activeElement)) draw();
  }, 60000);
}
