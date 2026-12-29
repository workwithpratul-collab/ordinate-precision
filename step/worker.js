// Reads STEP files away from the page, so nothing freezes. occt-import-js (LGPL-2.1), licence texts beside this file.
importScripts("occt-import-js.js");
const ready = occtimportjs();
onmessage = async ({ data }) => {
  try {
    const occt = await ready;
    const r = occt.ReadStepFile(new Uint8Array(data), {
      linearUnit: "millimeter",
      linearDeflectionType: "bounding_box_ratio",
      linearDeflection: 0.0008,
      angularDeflection: 0.35,
    });
    if (!r.success || !r.meshes.length) throw new Error("empty");
    let n = 0;
    for (const m of r.meshes) n += m.index.array.length;
    const out = new Float32Array(n * 3);
    let k = 0;
    for (const m of r.meshes) {
      const p = m.attributes.position.array;
      for (const i of m.index.array) {
        out[k++] = p[i * 3];
        out[k++] = p[i * 3 + 1];
        out[k++] = p[i * 3 + 2];
      }
    }
    postMessage({ tri: out }, [out.buffer]);
  } catch {
    postMessage({ error: true });
  }
};
