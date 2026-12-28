// How many parts of an order are measured. The middle plan follows the common "zero accepted" table for a 1.0 % quality level.
export const PLANS = [
  { id: "key", name: "First and last", says: "Good for simple parts and prototypes." },
  { id: "plan", name: "By the table", says: "If one is out, we stop and check them all." },
  { id: "all", name: "Every part", says: "For parts that cannot fail. It adds time and cost." },
];
const TABLE = [
  [150, 13],
  [280, 20],
  [500, 29],
];
/** @param {number} n @param {string} plan */
export function measured(n, plan) {
  if (plan === "all") return n;
  if (plan === "key") return Math.min(n, 2);
  return Math.min(n, (TABLE.find(([max]) => n <= max) ?? [0, 34])[1]);
}
