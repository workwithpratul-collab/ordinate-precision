// The part checker: open a file, turn it, and see its size, weight and which machines can hold it.
import { measure, readStl } from "../domain/geometry.js";
import { MACHINES, verdict } from "../domain/machines.js";
import { material } from "../domain/materials.js";
import { size, weight } from "../domain/units.js";
import { keepPart, openPart } from "../data/part.js";
import { ROOT } from "../config.js";
import { el, near, need } from "./dom.js";
import { onUnit, unit } from "./units.js";

/** @param {HTMLElement} root */
export function startTry(root) {
  const canvas = /** @type {HTMLCanvasElement} */ (need("canvas", root));
  const input = /** @type {HTMLInputElement} */ (need('input[type="file"]', root));
  const drop = need("[data-drop]", root);
  const name = need(".try-name", root);
  const says = need(".try-says", root);
  const list = need(".try-fits", root);
  const swap = need(".try-units", root);
  /** @type {ReturnType<typeof import("./view.js").startView>|null} */
  let view = null;
  /** @type {{name:string, tri:Float32Array, unitless:boolean, sample:boolean}|null} */
  let part = null;
  let inch = false;
  /** Once a visitor has opened a file, the late sample never writes over the answer to it. */
  let asked = false;
  const facts = () => {
    if (!part) return;
    const m = measure(part.tri);
    const k = inch ? 25.4 : 1;
    const box = m.size.map((v) => v * k);
    const volume = m.volume * k ** 3;
    const u = unit();
    need(".try-size", root).textContent = `${box.map((v) => size(v, u)).join(" × ")} ${u}`;
    need(".try-weight", root).textContent =
      `${weight(volume, material("aluminium").density, u)} in aluminum`;
    const v = verdict(box);
    says.textContent = v.text;
    list.replaceChildren(
      ...MACHINES.map((q) => {
        const yes = v.list.includes(q);
        const li = el("li", yes ? "yes" : "no", q.name);
        li.append(el("span", "sr", yes ? ": fits" : ": does not fit"));
        return li;
      }),
    );
    return { size: box, volume };
  };
  const show = (/** @type {NonNullable<typeof part>} */ p) => {
    part = p;
    name.textContent = p.name;
    name.classList.remove("wrong");
    swap.hidden = !p.unitless || p.sample;
    swap.textContent = inch ? "Drawn in millimeters instead?" : "Drawn in inches instead?";
    view?.show(p.tri);
    facts();
    root.classList.add("open");
  };
  /** @param {File|undefined} file */
  const open = async (file) => {
    if (!file) return;
    asked = true;
    root.classList.add("busy");
    name.textContent = `Opening ${file.name}`;
    try {
      const { tri, unitless } = await openPart(file);
      inch = false;
      show({ name: file.name, tri, unitless, sample: false });
      // A part 3 mm long is more often a part 3 inches long.
      if (unitless && Math.max(...measure(tri).size) < 12) swap.click();
    } catch (e) {
      name.textContent = e instanceof Error ? e.message : "We could not open that file.";
      name.classList.add("wrong");
    }
    root.classList.remove("busy");
    input.value = "";
  };
  input.addEventListener("change", () => open(input.files?.[0]));
  swap.addEventListener("click", () => {
    inch = !inch;
    if (part) show(part);
  });
  for (const n of ["dragenter", "dragover"])
    root.addEventListener(n, (e) => {
      e.preventDefault();
      drop.classList.add("over");
    });
  root.addEventListener("dragleave", (e) => {
    if (!root.contains(/** @type {Node|null} */ (/** @type {DragEvent} */ (e).relatedTarget)))
      drop.classList.remove("over");
  });
  root.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    open(/** @type {DragEvent} */ (e).dataTransfer?.files[0]);
  });
  canvas.addEventListener("turned", () => root.classList.add("turned"), { once: true });
  need(".try-go", root).addEventListener("click", () => {
    const f = facts();
    if (part && f)
      keepPart({ name: part.name, ...f, picture: view?.picture(), sample: part.sample });
  });
  onUnit(facts);
  near(
    root,
    async () => {
      const file = fetch(`${ROOT}part/sample-housing.stl`).then((r) => r.arrayBuffer());
      try {
        view = (await import("./view.js")).startView(canvas);
        root.classList.add("live");
      } catch {
        root.classList.add("flat");
      }
      const tri = readStl(await file);
      if (part) view?.show(part.tri);
      else {
        const answer = asked ? [name.textContent, name.className] : null;
        show({ name: "Our sample housing", tri, unitless: true, sample: true });
        if (answer) [name.textContent, name.className] = answer;
      }
    },
    "350px",
  );
}
