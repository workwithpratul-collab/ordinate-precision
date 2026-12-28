// Asking for a price: the part, then how many of what, then who. A job sheet fills itself in beside the questions.
import { MATERIALS } from "../domain/materials.js";
import { measure } from "../domain/geometry.js";
import { emailOk } from "../domain/quotes.js";
import { size } from "../domain/units.js";
import { keepPart, keptPart, openPart } from "../data/part.js";
import { readQuotes, saveQuotes } from "../data/store.js";
import { ROOT, still } from "../config.js";
import { el, need } from "./dom.js";
import { roll, tick } from "./feel.js";
import { onUnit, unit } from "./units.js";

const QTY = [1, 10, 50, 250];
const FINISH = /** @type {const} */ ([
  ["none", "As cut"],
  ["blast", "Bead blast"],
  ["anodize", "Anodize"],
  ["plate", "Plating"],
  ["unsure", "Not sure"],
]);
export const finishName = (/** @type {string} */ id) =>
  FINISH.find((f) => f[0] === id)?.[1] ?? "As cut";
const NEED = ["No rush", "4 weeks", "2 weeks", "Sooner"];
const TITLES = ["Your part", "How many, of what", "Who gets the price"];

export function startQuote() {
  const root = need("#quote");
  const form = /** @type {HTMLFormElement} */ (need("form", root));
  const card = need(".traveler", root);
  /** @type {any} */
  const a = {
    part: keptPart(),
    qty: 0,
    material: "",
    finish: "none",
    need: "",
    words: "",
    who: "",
    firm: "",
    email: "",
  };
  let at = a.part ? 1 : 0;

  // ---- the job sheet
  const rows = /** @type {Record<string, HTMLElement>} */ ({});
  const sheet = el("div", "job-sheet num");
  const pic = el("div", "job-pic");
  const dl = el("dl");
  for (const k of ["Part", "Size", "Quantity", "Material", "Finish", "Needed in", "For"]) {
    const d = el("div");
    rows[k] = el("dd");
    d.append(el("dt", "", k), rows[k]);
    dl.append(d);
  }
  sheet.append(el("p", "job-head", "Job sheet"), pic, dl);
  card.append(sheet);
  let drawn = "";
  const fill = () => {
    const p = a.part;
    const u = unit();
    const src = p?.picture ?? "";
    if (src !== drawn || !pic.childElementCount) {
      drawn = src;
      if (src) {
        const i = el("img");
        i.src = src;
        i.alt = `Picture of ${p.name}`;
        i.width = 480;
        i.height = 360;
        pic.replaceChildren(i);
      } else
        pic.replaceChildren(
          el("span", "", p ? "We will open this one here" : "Your part shows here"),
        );
    }
    const set = (/** @type {string} */ k, /** @type {string} */ v) => {
      if ((rows[k].textContent ?? "") === v) return;
      if (v.length > 28 || !rows[k].textContent) rows[k].textContent = v;
      else roll(rows[k], v);
      rows[k].parentElement?.classList.toggle("set", !!v);
    };
    set("Part", p?.name ?? "");
    set(
      "Size",
      p?.size.length
        ? `${p.size.map((/** @type {number} */ v) => size(v, u)).join(" × ")} ${u}`
        : "",
    );
    set("Quantity", a.qty ? String(a.qty) : "");
    set(
      "Material",
      a.material === "unsure"
        ? "Please suggest one"
        : (MATERIALS.find((m) => m.id === a.material)?.name ?? ""),
    );
    set("Finish", at > 0 ? finishName(a.finish) : "");
    set("Needed in", a.need);
    set("For", [a.who, a.firm].filter(Boolean).join(", "));
  };
  onUnit(fill);

  // ---- the questions
  /** @param {string} id @param {string} text @param {HTMLElement} input @param {string} [wrong] */
  const field = (id, text, input, wrong = "") => {
    const d = el("div", "field");
    const l = el("label", "", text);
    l.htmlFor = id;
    input.id = id;
    const e = el("p", "wrong", wrong);
    e.id = `${id}-e`;
    e.hidden = true;
    d.append(l, input, e);
    return d;
  };
  /** @param {string} name @param {string} title @param {readonly (readonly [string|number,string])[]} list @param {string} key */
  const pick = (name, title, list, key) => {
    const f = el("fieldset", "picks");
    f.append(el("legend", "", title));
    const row = el("div", "picks-row");
    list.forEach(([v, t]) => {
      const l = el("label", "pick");
      const i = el("input");
      i.type = "radio";
      i.name = name;
      i.value = String(v);
      i.checked = String(a[key]) === String(v);
      i.addEventListener("change", () => {
        a[key] = typeof v === "number" ? v : v;
        tick();
        fill();
        f.classList.remove("bad");
      });
      l.append(i, el("span", "", t));
      row.append(l);
    });
    f.append(row);
    return f;
  };
  const steps = [
    () => {
      const box = el("div");
      const l = el("label", "drop");
      const i = el("input", "sr");
      i.type = "file";
      i.id = "q-file";
      const t = el("b", "", a.part ? a.part.name : "Open or drop your file");
      const s = el(
        "span",
        "",
        a.part
          ? "Choose another"
          : "STEP and STL show here at once. PDF, DXF, SLDPRT and others are fine too.",
      );
      l.append(i, t, s);
      const take = async (/** @type {File|undefined} */ f) => {
        if (!f) return;
        t.textContent = `Opening ${f.name}`;
        s.textContent = "";
        a.part = { name: f.name, size: [], volume: 0 };
        try {
          const { tri } = await openPart(f);
          const m = measure(tri);
          const c = el("canvas", "off");
          c.style.cssText = "position:fixed;left:-999px;width:480px;height:360px";
          document.body.append(c);
          let picture = "";
          try {
            const v = (await import("./view.js")).startView(c);
            v.show(tri);
            await new Promise((ok) => setTimeout(ok, 120));
            picture = v.picture();
            v.stop();
          } catch {
            // No 3D here. The sheet simply has no picture.
          }
          c.remove();
          a.part = { name: f.name, size: m.size, volume: m.volume, picture };
        } catch {
          // Any other file is welcome. A person opens it.
        }
        keepPart(a.part);
        fill();
        go(1, 1);
      };
      i.addEventListener("change", () => take(i.files?.[0]));
      l.addEventListener("dragover", (e) => (e.preventDefault(), l.classList.add("over")));
      l.addEventListener("dragleave", () => l.classList.remove("over"));
      l.addEventListener(
        "drop",
        (e) => (e.preventDefault(), l.classList.remove("over"), take(e.dataTransfer?.files[0])),
      );
      const none = el(
        "button",
        "link",
        a.part ? "Keep this part" : "I only have a sketch or an old part",
      );
      none.type = "button";
      none.addEventListener("click", () => {
        if (!a.part) a.part = { name: "Sketch or sample to follow", size: [], volume: 0 };
        fill();
        go(1, 1);
      });
      box.append(
        l,
        none,
        el(
          "p",
          "small-print",
          "Nothing is sent before the last step. This is a concept site, so nothing is sent at all.",
        ),
      );
      return box;
    },
    () => {
      const box = el("div");
      const q = pick(
        "qty",
        "How many?",
        [...QTY.map((n) => /** @type {[number,string]} */ ([n, String(n)]))],
        "qty",
      );
      const other = el("input");
      other.type = "number";
      other.min = "1";
      other.inputMode = "numeric";
      other.placeholder = "Other";
      other.setAttribute("aria-label", "Another number");
      if (a.qty && !QTY.includes(a.qty)) other.value = String(a.qty);
      other.addEventListener("input", () => {
        const n = Math.max(0, Math.floor(Number(other.value) || 0));
        a.qty = n;
        for (const r of /** @type {NodeListOf<HTMLInputElement>} */ (
          q.querySelectorAll("input[type=radio]")
        ))
          r.checked = Number(r.value) === n;
        fill();
      });
      need(".picks-row", q).append(other);
      box.append(
        q,
        pick(
          "mat",
          "Material",
          [
            ...MATERIALS.map((m) => /** @type {[string,string]} */ ([m.id, m.short])),
            ["unsure", "Not sure"],
          ],
          "material",
        ),
        pick("fin", "Finish", FINISH, "finish"),
        pick(
          "need",
          "When do you need it?",
          NEED.map((n) => /** @type {[string,string]} */ ([n, n])),
          "need",
        ),
      );
      return box;
    },
    () => {
      const box = el("div");
      const who = el("input");
      who.autocomplete = "name";
      who.value = a.who;
      const firm = el("input");
      firm.autocomplete = "organization";
      firm.value = a.firm;
      const mail = el("input");
      mail.type = "email";
      mail.autocomplete = "email";
      mail.value = a.email;
      const words = el("textarea");
      words.rows = 3;
      words.value = a.words;
      const two = el("div", "fields");
      two.append(
        field("q-who", "Your name", who, "Please tell us your name."),
        field("q-firm", "Company, if there is one", firm),
      );
      box.append(
        two,
        field("q-mail", "Email", mail, "Please check the email. The price goes there."),
        field("q-words", "Which sizes must be right? What does it do?", words),
      );
      box.addEventListener("input", () => {
        Object.assign(a, {
          who: who.value.trim(),
          firm: firm.value.trim(),
          email: mail.value.trim(),
          words: words.value.trim(),
        });
        fill();
      });
      return box;
    },
  ];
  /** @param {number} n @param {1|-1} way */
  function go(n, way) {
    at = n;
    const head = el("ol", "q-steps");
    TITLES.forEach((t, i) => {
      const li = el("li", i < n ? "done" : i === n ? "on" : "");
      if (i < n) {
        const b = el("button", "", t);
        b.type = "button";
        b.addEventListener("click", () => go(i, -1));
        li.append(b);
      } else li.append(el("span", "", t));
      if (i === n) li.setAttribute("aria-current", "step");
      head.append(li);
    });
    const h = el("h1", "", ["Send the part", "How many, of what?", "Who gets the price?"][n]);
    h.tabIndex = -1;
    const body = steps[n]();
    const row = el("div", "q-row");
    if (n > 0) {
      const b = el("button", "link", "Back");
      b.type = "button";
      b.addEventListener("click", () => go(n - 1, -1));
      row.append(b);
      const next = el("button", "button", n === 2 ? "Ask for a price" : "Carry on");
      next.type = "submit";
      row.append(next);
    }
    form.replaceChildren(head, h, body, row);
    fill();
    h.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
    if (!still)
      body.animate(
        [
          { transform: `translateX(${way * 3}rem)`, opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 400, easing: "cubic-bezier(.22,1,.36,1)" },
      );
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (at === 0) return;
    if (at === 1) {
      const open = [
        [!a.qty, "qty"],
        [!a.material, "mat"],
      ].filter(([w]) => w);
      open.forEach(([, n]) => need(`[name=${n}]`, form).closest("fieldset")?.classList.add("bad"));
      if (open.length) return need(`[name=${open[0][1]}]`, form).focus();
      return go(2, 1);
    }
    const who = /** @type {HTMLInputElement} */ (need("#q-who"));
    const mail = /** @type {HTMLInputElement} */ (need("#q-mail"));
    const bad = /** @type {[HTMLInputElement, boolean][]} */ ([
      [who, !a.who],
      [mail, !emailOk(a.email)],
    ]);
    bad.forEach(([i, w]) => {
      need(`#${i.id}-e`).hidden = !w;
      i.setAttribute("aria-invalid", String(w));
      if (w) i.setAttribute("aria-describedby", `${i.id}-e`);
      else i.removeAttribute("aria-describedby");
    });
    const first = bad.find(([, w]) => w);
    if (first) return first[0].focus();
    const list = readQuotes();
    const no = Math.max(1040, ...list.map((q) => q.no)) + 1;
    const p = a.part ?? { name: "Sketch or sample to follow", size: [], volume: 0 };
    saveQuotes([
      {
        id: `w${no}`,
        no,
        at: Date.now(),
        stage: "new",
        who: a.who,
        firm: a.firm,
        email: a.email,
        part: p.name,
        size: p.size,
        volume: p.volume,
        picture: p.picture,
        material: a.material,
        qty: a.qty,
        finish: a.finish,
        need: a.need === "No rush" ? "No rush" : a.need,
        words: a.words,
      },
      ...list,
    ]);
    keepPart(null);
    done(no);
  });
  /** @param {number} no */
  function done(no) {
    const h = el("h1", "", "It is with a machinist");
    h.tabIndex = -1;
    const see = el("a", "button", "See it on the quote board");
    see.href = `${ROOT}board/#w${no}`;
    const again = el("a", "link", "Send another part");
    again.href = "./";
    const row = el("div", "q-row");
    row.append(see, again);
    const box = el("div");
    box.append(
      el(
        "p",
        "lead",
        `Job ${no}. A price goes to ${a.email} within one working day. If something is unclear, all the questions come in that one email.`,
      ),
      row,
      el("p", "small-print", "This is a concept site. Nothing was sent, and nobody will write."),
    );
    form.replaceChildren(h, box);
    need(".job-head", card).textContent = `Job ${no}`;
    root.classList.add("sent");
    h.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
  }
  go(at, 1);
}
