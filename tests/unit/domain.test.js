import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { measure, readStl } from "../../src/domain/geometry.js";
import { fits, MACHINES, verdict } from "../../src/domain/machines.js";
import { SAMPLE } from "../../src/domain/materials.js";
import {
  emailOk,
  left,
  missing,
  samples,
  toPrice,
  winRate,
  workHours,
} from "../../src/domain/quotes.js";
import { about, size, weight } from "../../src/domain/units.js";
import path from "../../src/data/path.json" with { type: "json" };

const file = () => {
  const b = readFileSync("public/part/sample-housing.stl");
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
describe("reading a part", () => {
  test("the sample part measures what the site says it does", () => {
    const m = measure(readStl(/** @type {ArrayBuffer} */ (file())));
    m.size.forEach((v, i) => expect(v).toBeCloseTo(SAMPLE.size[i], 1));
    expect(m.volume).toBeCloseTo(SAMPLE.volume, 0);
  });
  test("a text file is read too, and nonsense is refused", () => {
    const v = [
      [0, 0, 0],
      [0, 10, 0],
      [10, 0, 0],
      [0, 0, 0],
      [10, 0, 0],
      [0, 0, 10],
      [0, 0, 0],
      [0, 0, 10],
      [0, 10, 0],
      [10, 0, 0],
      [0, 10, 0],
      [0, 0, 10],
    ];
    const text = `solid a\n${v.map((p) => `vertex ${p.join(" ")}`).join("\n")}\nendsolid`;
    const m = measure(readStl(/** @type {ArrayBuffer} */ (new TextEncoder().encode(text).buffer)));
    expect(m.size).toEqual([10, 10, 10]);
    expect(m.volume).toBeCloseTo(1 / 6, 5);
    expect(
      readStl(/** @type {ArrayBuffer} */ (new TextEncoder().encode("hello").buffer)),
    ).toHaveLength(0);
  });
});
describe("what fits", () => {
  const [three, , lathe] = MACHINES;
  test("a part may be turned round to fit", () => expect(fits([100, 420, 900], three)).toBe(true));
  test("a lathe wants something round", () => {
    expect(fits([40, 40, 300], lathe)).toBe(true);
    expect(fits([40, 90, 300], lathe)).toBe(false);
  });
  test("too large says so", () => {
    expect(verdict([3000, 100, 100]).list).toHaveLength(0);
    expect(verdict([3000, 100, 100]).text).toMatch(/Too large/);
  });
});
test("inches and millimetres", () => {
  expect(size(150, "in")).toBe("5.906");
  expect(size(48.006, "mm", 3)).toBe("48.006");
  expect(about(980, "in")).toBe("38.5");
  expect(weight(261.5, 2.7, "mm")).toBe("706 g");
  expect(weight(261.5, 2.7, "in")).toBe("1.56 lb");
});
describe("the quote board", () => {
  const fri = new Date(2026, 5, 5, 12).getTime();
  test("the weekend does not count", () => expect(workHours(fri, fri + 72 * 36e5)).toBe(24));
  test("least time left comes first", () => {
    const wed = new Date(2026, 5, 3, 15).getTime();
    expect(toPrice(samples(wed), wed).map((q) => q.no)).toEqual([1047, 1048]);
    expect(left({ ...samples(wed)[0], at: wed - 30 * 36e5 }, wed).text).toBe("6 h late");
  });
  test("every gap is asked about once", () => {
    expect(
      missing({ material: "unsure", qty: 0, finish: "unsure", need: "", size: [] }),
    ).toHaveLength(5);
    expect(
      missing({ material: "brass", qty: 2, finish: "none", need: "May", size: [1, 1, 1] }),
    ).toHaveLength(0);
  });
  test("win rate", () => expect(winRate(samples(fri))).toBe(50));
  test("email", () => {
    expect(emailOk("a@b.co")).toBe(true);
    expect(emailOk("a@b")).toBe(false);
  });
});
test("the film and the tool positions have the same length", () => {
  expect(path.rows).toHaveLength(271);
  for (const [x, y, , op] of path.rows) {
    expect(Math.abs(x)).toBeLessThan(120);
    expect(Math.abs(y)).toBeLessThan(80);
    expect(op).toBeLessThan(path.tools.length);
  }
});
