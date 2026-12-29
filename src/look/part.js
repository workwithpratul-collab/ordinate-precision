// The finished part, as a map of depths. The cutter can go nowhere else, so any stroke of a finger uncovers it.
export const W = 150;
export const H = 100;
export const DEEP = 16; // mm for a full black

/** Three soft passes along rows, then columns. Done by hand, because Safari has no canvas filters.
 * @param {Uint8ClampedArray} px @param {number} ch @param {number} w @param {number} h @param {number} r */
function smear(px, ch, w, h, r) {
  let a = new Float32Array(w * h);
  let b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + ch];
  const d = r * 2 + 1;
  for (let pass = 0; pass < (r > 1 ? 3 : 1); pass++)
    for (const [n, step, lines, jump] of [
      [w, 1, h, w],
      [h, w, w, 1],
    ]) {
      for (let l = 0; l < lines; l++) {
        const s = l * jump;
        const at = (/** @type {number} */ i) => a[s + Math.max(0, Math.min(n - 1, i)) * step];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < n; i++) {
          b[s + i * step] = sum / d;
          sum += at(i + r + 1) - at(i - r);
        }
      }
      [a, b] = [b, a];
    }
  return a;
}

/** @param {number} k points per millimetre */
export function part(k = 9) {
  const c = document.createElement("canvas");
  c.width = W * k;
  c.height = H * k;
  const g = /** @type {CanvasRenderingContext2D} */ (
    c.getContext("2d", { willReadFrequently: true })
  );
  g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  const ink = (/** @type {number} */ mm) => {
    const v = 255 - Math.round((mm / DEEP) * 255);
    return `rgb(${v},${v},${v})`;
  };
  /** @param {(p:Path2D)=>void} draw @param {number} mm @param {number} [rim] how far down its broken edge goes */
  const cut = (draw, mm, rim = 0) => {
    const p = new Path2D();
    draw(p);
    if (rim) {
      g.strokeStyle = ink(rim);
      g.lineWidth = 1.5;
      g.lineJoin = "round";
      g.stroke(p);
    }
    g.fillStyle = ink(mm);
    g.fill(p, "evenodd");
  };
  const round =
    (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
    (/** @type {Path2D} */ p) =>
      p.arc(x, y, r, 0, 7);
  // everything outside the part goes deep
  g.fillStyle = ink(14.5);
  g.fillRect(-W, -H, W * 2, H * 2);
  // the body: a plate with four ears
  const body = (/** @type {Path2D} */ p, d = 0) => {
    p.roundRect(-54 - d, -31 - d, 108 + d * 2, 62 + d * 2, 13 + d);
    for (const [x, y] of [
      [-57, -32],
      [57, -32],
      [-57, 32],
      [57, 32],
    ]) {
      const q = new Path2D();
      q.arc(x, y, 10.5 + d, 0, 7);
      p.addPath(q);
    }
  };
  const p1 = new Path2D();
  body(p1, 0.8);
  g.fillStyle = ink(1.3);
  g.fill(p1, "nonzero");
  const p0 = new Path2D();
  body(p0);
  g.fillStyle = ink(0.5);
  g.fill(p0, "nonzero");
  // ears sit lower than the plate
  for (const [x, y] of [
    [-57, -32],
    [57, -32],
    [-57, 32],
    [57, 32],
  ]) {
    cut(round(x, y, 9.2), 3.4, 1.4);
    cut(round(x, y, 3.6), 14.5, 4.4);
  }
  // six pockets around the bore, with ribs left between them. Every inside corner is round, because a round cutter made it
  const D = Math.PI / 180;
  const pockets = (/** @type {number} */ grow) => {
    const q = document.createElement("canvas");
    q.width = c.width;
    q.height = c.height;
    const m = /** @type {CanvasRenderingContext2D} */ (
      q.getContext("2d", { willReadFrequently: true })
    );
    m.setTransform(k, 0, 0, k, q.width / 2, q.height / 2);
    m.beginPath();
    m.roundRect(-48.5, -25.5, 97, 51, 7);
    m.fill();
    m.globalCompositeOperation = "destination-out";
    m.beginPath();
    m.arc(0, 0, 25, 0, 7);
    m.fill();
    m.lineWidth = 3.4;
    m.beginPath();
    for (const a of [30, 90, 150, 210, 270, 330]) {
      m.moveTo(0, 0);
      m.lineTo(Math.cos(a * D) * 80, Math.sin(a * D) * 80);
    }
    m.stroke();
    for (const [x, y] of [
      [-57, -32],
      [57, -32],
      [-57, 32],
      [57, 32],
    ]) {
      m.beginPath();
      m.arc(x, y, 13, 0, 7);
      m.fill();
    }
    // smear and sharpen: corners come out round
    const b = document.createElement("canvas");
    b.width = q.width;
    b.height = q.height;
    const n = /** @type {CanvasRenderingContext2D} */ (
      b.getContext("2d", { willReadFrequently: true })
    );
    const im = m.getImageData(0, 0, q.width, q.height);
    const a = smear(im.data, 3, q.width, q.height, Math.round(k * 1.7));
    const v = parseInt(ink(grow ? 1.3 : 9.5).slice(4), 10);
    for (let i = 0; i < a.length; i++) {
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
      im.data[i * 4 + 3] = a[i] > (grow ? 96 : 134) ? 255 : 0;
    }
    n.putImageData(im, 0, 0);
    g.save();
    g.resetTransform();
    g.drawImage(b, 0, 0);
    g.restore();
  };
  pockets(1);
  pockets(0);
  // the bore, its seat, and six screws
  cut(round(0, 0, 21.4), 2.6, 1.2);
  cut(round(0, 0, 17.6), 5.2, 3.2);
  cut(round(0, 0, 12.2), 14.8, 5.9);
  for (let i = 0; i < 6; i++)
    cut(round(Math.cos(i * 60 * D + 0.52) * 19.5, Math.sin(i * 60 * D + 0.52) * 19.5, 1.15), 9, 0);
  // softened by a hair, so edges catch the light
  const o = g.getImageData(0, 0, c.width, c.height);
  const a = smear(o.data, 0, c.width, c.height, 1);
  for (let i = 0; i < a.length; i++) o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = a[i];
  g.putImageData(o, 0, 0);
  return c;
}
