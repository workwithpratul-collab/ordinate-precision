// Opening a file, and carrying a short note about it from page to page. The file itself never leaves the browser.
import { readStl } from "../domain/geometry.js";
import { ROOT } from "../config.js";

/** @typedef {{name:string, size:number[], volume:number, picture?:string, sample?:boolean}} PartNote */
const KEY = "ordinate.part";
export const LIMIT = 80;

/** @param {File} file @returns {Promise<{tri:Float32Array, unitless:boolean}>} */
export async function openPart(file) {
  if (file.size > LIMIT * 1048576)
    throw new Error(
      `That file is over ${LIMIT} MB. Send it with the form and we will open it here.`,
    );
  const buf = await file.arrayBuffer();
  if (/\.stl$/i.test(file.name)) {
    const tri = readStl(buf);
    if (!tri.length)
      throw new Error("We could not read that STL. Try saving it again, or send a STEP file.");
    return { tri, unitless: true };
  }
  if (/\.(step|stp)$/i.test(file.name)) return { tri: await readStep(buf), unitless: false };
  throw new Error("We can open STEP and STL files here. For anything else, send it with the form.");
}
/** @param {ArrayBuffer} buf @returns {Promise<Float32Array>} */
function readStep(buf) {
  return new Promise((ok, no) => {
    const w = new Worker(new URL(`${ROOT}step/worker.js`, location.href));
    const fail = () => {
      w.terminate();
      no(
        new Error(
          "We could not read that STEP file. Send it with the form and we will open it here.",
        ),
      );
    };
    const late = setTimeout(fail, 60000);
    w.onmessage = ({ data }) => {
      clearTimeout(late);
      if (data.error) return fail();
      w.terminate();
      ok(data.tri);
    };
    w.onerror = fail;
    w.postMessage(buf, [buf]);
  });
}
/** @param {PartNote|null} p */
export function keepPart(p) {
  try {
    if (p) sessionStorage.setItem(KEY, JSON.stringify(p));
    else sessionStorage.removeItem(KEY);
  } catch {
    // The form works without it.
  }
}
/** @returns {PartNote|null} */
export function keptPart() {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return p && Array.isArray(p.size) ? p : null;
  } catch {
    return null;
  }
}
