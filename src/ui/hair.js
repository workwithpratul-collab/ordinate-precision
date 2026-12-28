// The room for error beside a human hair, both at the same scale. Hair is about 0.07 mm across.
import { size } from "../domain/units.js";
import { ROOT, still } from "../config.js";
import { clamp, near, need, picture } from "./dom.js";
import { onUnit, unit } from "./units.js";

export const HAIR = 0.07;
const STEPS = [0.25, 0.2, 0.125, 0.1, 0.075, 0.05, 0.025, 0.02, 0.013, 0.01, 0.005];
/** Slider to millimetres, kept to values people really write on drawings. @param {number} v */
export const room = (v) => {
  const raw = 0.25 * Math.pow(0.005 / 0.25, clamp(v / 100));
  return STEPS.reduce((a, b) =>
    Math.abs(Math.log(b / raw)) < Math.abs(Math.log(a / raw)) ? b : a,
  );
};
/** @param {number} mm */
export const advice = (mm) =>
  mm >= 0.1
    ? "Normal work. It costs nothing extra, and it is right for most of a part."
    : mm >= 0.05
      ? "Still easy. Good for faces that meet and holes that line up."
      : mm >= 0.02
        ? "A careful last pass and a measurement. Right for bearing seats and sliding fits."
        : mm >= 0.01
          ? "Slow work in a warm, steady room. Ask for it only where two parts touch."
          : "Close to the limit. This size alone can cost more than the rest of the part.";

export function startHair() {
  const root = need("#tight");
  const input = /** @type {HTMLInputElement} */ (need("input", root));
  const canvas = /** @type {HTMLCanvasElement} */ (need("canvas", root));
  const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  const big = need(".tight-size", root);
  const says = need(".tight-says", root);
  let mm = room(Number(input.value));
  let shown = mm;
  let busy = false;
  /** @type {HTMLImageElement|null} */
  let strand = null;
  /** @type {HTMLImageElement|null} */
  let steel = null;
  near(root, async () => {
    [strand, steel] = await Promise.all([
      picture(`${ROOT}tight/hair.webp`),
      picture(`${ROOT}tight/steel.webp`),
    ]);
    draw();
  });
  const draw = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== Math.round(w * d)) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    pen.setTransform(d, 0, 0, d, 0, 0);
    pen.clearRect(0, 0, w, h);
    // Two blocks of metal with a gap between them, and a hair lying on the lower one.
    // ± means the size may miss on either side, so the whole room is twice the number.
    const both = shown * 2;
    const k = Math.min((h * 0.52) / Math.max(HAIR, both), (w * 0.5) / HAIR);
    const thick = HAIR * k;
    const gap = both * k;
    const base = h * 0.5 + Math.max(thick, gap) / 2;
    const split = w * 0.52;
    if (steel) {
      pen.drawImage(steel, 0, base, w, Math.max(h - base, (w / steel.width) * steel.height));
      const top = base - gap;
      pen.save();
      pen.beginPath();
      pen.rect(split, 0, w - split, top);
      pen.clip();
      pen.translate(0, top);
      pen.scale(1, -1);
      pen.drawImage(steel, split - w * 0.3, 0, w, Math.max(top, (w / steel.width) * steel.height));
      pen.restore();
    }
    // The room itself, in blue.
    pen.fillStyle = "#2a62e0";
    pen.fillRect(split, base - gap, w - split, gap);
    if (strand) {
      // In the picture the hair is 402 of 440 high, from line 19, and its cut end is at 2524 of 2560.
      const q = thick / ((402 / 440) * strand.height);
      const pw = strand.width * q;
      const ph = strand.height * q;
      const end = split - Math.min(w * 0.04, thick * 0.3);
      const left = end - pw * (2524 / 2560);
      pen.save();
      pen.shadowColor = "rgb(0 0 0 / .6)";
      pen.shadowBlur = Math.min(26, thick * 0.16);
      pen.shadowOffsetY = Math.min(8, thick * 0.05) * d;
      pen.drawImage(strand, left, base - ph * (421 / 440), pw, ph);
      // A very thin hair would end before the edge of the picture. It carries on in mirrored pieces, which leave no seam.
      const piece = pw * 0.8;
      for (let x = left, k = 1; x > 0; x -= piece, k++) {
        pen.save();
        pen.translate(k % 2 ? x : x - piece, base - ph * (421 / 440));
        if (k % 2) pen.scale(-1, 1);
        pen.drawImage(strand, 0, 0, strand.width * 0.8, strand.height, 0, 0, piece + 0.5, ph);
        pen.restore();
      }
      pen.restore();
    }
    // Names and sizes, as on a drawing.
    pen.font = `600 ${w < 500 ? 15 : 18}px "Saira Variable", sans-serif`;
    pen.fillStyle = "#f2f5f6";
    pen.textAlign = "center";
    pen.fillText("Human hair", split * 0.5, base - thick - 18);
    pen.textAlign = "left";
    const ty = base - gap / 2;
    const inside = gap > 34;
    const tx = split + (inside ? 18 : 0);
    if (inside) pen.fillText("Room for error", tx, ty + 6);
    else {
      pen.fillStyle = "#15191b";
      const label = "Room for error";
      const lw = pen.measureText(label).width;
      pen.fillStyle = "#15191b";
      pen.fillRect(split + 16, base - gap - 52, lw + 24, 34);
      pen.fillStyle = "#f2f5f6";
      pen.fillText(label, split + 28, base - gap - 29);
      pen.strokeStyle = "#15191b";
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(split + 40, base - gap - 18);
      pen.lineTo(split + 40, base - gap / 2);
      pen.stroke();
    }
  };
  const move = () => {
    const to = Math.log(mm);
    const at = Math.log(shown);
    const next = still ? to : at + (to - at) * 0.16;
    shown = Math.exp(Math.abs(next - to) < 0.002 ? to : next);
    draw();
    busy = shown !== mm && Math.abs(Math.log(shown) - to) > 0.002;
    if (busy) requestAnimationFrame(move);
  };
  const write = () => {
    mm = room(Number(input.value));
    const u = unit();
    const text = `±${size(mm, u, u === "in" ? 2 : 3)} ${u}`;
    big.textContent = text;
    const many = HAIR / (mm * 2);
    input.setAttribute(
      "aria-valuetext",
      `${text}, ${many >= 1.5 ? `${many.toFixed(0)} times thinner than a hair` : many > 0.7 ? "about one hair" : `${(1 / many).toFixed(1)} hairs`}`,
    );
    const t = advice(mm);
    if (says.textContent !== t) says.textContent = t;
    input.style.setProperty("--at", `${input.value}%`);
    if (!busy) {
      busy = true;
      requestAnimationFrame(move);
    }
  };
  input.addEventListener("input", write);
  onUnit(write);
  document.fonts?.ready.then(draw);
  addEventListener("resize", () => {
    canvas.width = 0;
    draw();
  });
}
