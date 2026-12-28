// A film made of still pictures, moved by the reader's own scrolling.
import { clamp, picture } from "./dom.js";

export class Film {
  /** @param {HTMLCanvasElement} canvas @param {string[]} names @param {{x:number,y:number}} [focus] */
  constructor(canvas, names, focus = { x: 0.5, y: 0.5 }) {
    this.canvas = canvas;
    this.names = names;
    this.focus = focus;
    /** @type {(HTMLImageElement|undefined)[]} */
    this.pics = new Array(names.length);
    this.at = 0;
    this.drawn = -1;
    this.pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { alpha: false }));
    // Whatever changes the size of the box, the picture keeps its shape.
    new ResizeObserver(() => this.size()).observe(canvas);
    this.size();
  }
  size() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(this.canvas.clientWidth * d);
    const h = Math.round(this.canvas.clientHeight * d);
    if (!w || (this.canvas.width === w && this.canvas.height === h)) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.drawn = -1;
    this.draw();
  }
  /** Loads a few spread over the whole film first, then fills the gaps, so scrolling always has something close. */
  async load() {
    const n = this.names.length;
    /** @type {number[]} */
    const order = [];
    for (const step of [16, 8, 4, 2, 1])
      for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i);
    if (!order.includes(n - 1)) order.splice(1, 0, n - 1);
    const next = async () => {
      for (let i = order.shift(); i !== undefined; i = order.shift()) {
        const k = i;
        await picture(this.names[k])
          .then((p) =>
            p.decode().then(
              () => p,
              () => p,
            ),
          )
          .then((p) => {
            this.pics[k] = p;
            if (Math.abs(k - this.at * (n - 1)) < 9) this.draw();
          })
          .catch(() => {});
      }
    };
    await Promise.all([next(), next(), next(), next(), next(), next()]);
  }
  /** @param {number} p from 0 to 1 */
  go(p) {
    this.at = clamp(p);
    this.draw();
  }
  draw() {
    const n = this.names.length;
    const want = Math.round(this.at * (n - 1));
    let i = -1;
    for (let d = 0; d < n; d++) {
      if (this.pics[want - d]) i = want - d;
      else if (this.pics[want + d]) i = want + d;
      if (i >= 0) break;
    }
    if (i < 0 || i === this.drawn) return;
    const pic = /** @type {HTMLImageElement} */ (this.pics[i]);
    const { width: w, height: h } = this.canvas;
    const s = Math.max(w / pic.naturalWidth, h / pic.naturalHeight);
    const pw = pic.naturalWidth * s;
    const ph = pic.naturalHeight * s;
    this.pen.imageSmoothingQuality = "high";
    this.pen.drawImage(pic, (w - pw) * this.focus.x, (h - ph) * this.focus.y, pw, ph);
    this.drawn = i;
    this.canvas.dataset.ready = "1";
  }
}
/** @param {string} dir @param {number} n */
export const frames = (dir, n) =>
  Array.from({ length: n }, (_, i) => `${dir}${String(i).padStart(3, "0")}.webp`);
