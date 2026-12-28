// The shop floor. Sizes are the largest part each machine can hold, in millimetres. A real shop puts its own list here.
export const MACHINES = [
  {
    id: "three",
    name: "3-axis mill",
    count: 4,
    max: [980, 480, 420],
    makes: "Plates, housings, brackets",
    why: "The quickest way to cut anything you can reach from one side at a time.",
    tight: 0.025,
  },
  {
    id: "five",
    name: "5-axis mill",
    count: 2,
    max: [420, 420, 300],
    makes: "Parts with features on every side",
    why: "One clamping instead of five, so faces line up with each other.",
    tight: 0.013,
  },
  {
    id: "turn",
    name: "Lathe with live tools",
    count: 3,
    max: [560, 280, 280],
    round: true,
    makes: "Shafts, bushings, fittings",
    why: "Turns the round part and mills the flats and holes before it lets go.",
    tight: 0.013,
  },
  {
    id: "wire",
    name: "Wire EDM",
    count: 1,
    max: [380, 280, 200],
    makes: "Hard steel, sharp inside corners",
    why: "A brass wire and a spark cut what no cutter can reach.",
    tight: 0.005,
  },
];
/** @typedef {typeof MACHINES[number]} Machine */

/** Fits in any way round. A lathe also needs a part that is round, or a square bar that turns inside its limit.
 * @param {number[]} part three sizes in mm @param {Machine} m */
export function fits(part, m) {
  const p = [...part].sort((a, b) => b - a);
  const q = [...m.max].sort((a, b) => b - a);
  if (!m.round) return p.every((v, i) => v <= q[i]);
  const [a, b, c] = p;
  const near = (/** @type {number} */ x, /** @type {number} */ y) =>
    Math.abs(x - y) <= Math.max(x, y) * 0.02;
  if (near(b, c)) return a <= q[0] && b <= q[1];
  if (near(a, b)) return c <= q[0] && a <= q[1];
  return false;
}
/** Which machines can hold it, and one sentence about it. @param {number[]} part */
export function verdict(part) {
  const list = MACHINES.filter((m) => fits(part, m));
  const big = Math.max(...part);
  const text = !list.length
    ? big > 2000
      ? "Too large for us. We can point you to a shop that has the room."
      : "Outside what we hold in one piece. Send it anyway: some parts can be split or turned round."
    : big < 6
      ? "Very small, but it can be held. A machinist will look at how."
      : `Fits ${list.length === 1 ? "one of our machines" : `${list.length} of our ${MACHINES.length} kinds of machine`}.`;
  return { list, text };
}
