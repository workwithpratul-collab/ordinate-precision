// Reads an STL file and measures it. Everything happens in the visitor's own browser.

/** @param {ArrayBuffer} buf @returns {Float32Array} nine numbers for each triangle, or an empty list */
export function readStl(buf) {
  const view = new DataView(buf);
  const n = buf.byteLength >= 84 ? view.getUint32(80, true) : 0;
  if (n && 84 + n * 50 <= buf.byteLength + 1) {
    const out = new Float32Array(n * 9);
    for (let i = 0, at = 84; i < n; i++, at += 50)
      for (let k = 0; k < 9; k++) out[i * 9 + k] = view.getFloat32(at + 12 + k * 4, true);
    return out;
  }
  const text = new TextDecoder().decode(buf);
  if (!/^\s*solid/i.test(text)) return new Float32Array();
  const nums = [];
  const row = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  for (let m = row.exec(text); m; m = row.exec(text)) nums.push(+m[1], +m[2], +m[3]);
  const whole = nums.length - (nums.length % 9);
  return nums.every(Number.isFinite) ? new Float32Array(nums.slice(0, whole)) : new Float32Array();
}
/** Outside sizes, volume in cm³ and surface in cm², when the numbers are millimetres.
 * @param {ArrayLike<number>} t */
export function measure(t) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  let vol = 0;
  let area = 0;
  for (let i = 0; i < t.length; i += 9) {
    for (let k = 0; k < 9; k++) {
      const v = t[i + k];
      const a = k % 3;
      if (v < lo[a]) lo[a] = v;
      if (v > hi[a]) hi[a] = v;
    }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [
      t[i],
      t[i + 1],
      t[i + 2],
      t[i + 3],
      t[i + 4],
      t[i + 5],
      t[i + 6],
      t[i + 7],
      t[i + 8],
    ];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    const ux = by - ay,
      uy = bz - az,
      uz = bx - ax,
      vx = cy - ay,
      vy = cz - az,
      vz = cx - ax;
    area += Math.hypot(ux * vy - uy * vx, uy * vz - uz * vy, uz * vx - ux * vz) / 2;
  }
  return {
    size: hi.map((h, k) => h - lo[k]),
    lo,
    volume: Math.abs(vol) / 1000,
    area: area / 100,
    triangles: t.length / 9,
  };
}
