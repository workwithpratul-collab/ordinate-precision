// The quote board: what came in, who answers next, and how long is left of the promise.
/** @typedef {"new"|"ask"|"sent"|"won"|"lost"} Stage */
/** @typedef {{id:string, no:number, at:number, stage:Stage, who:string, firm:string, email:string, part:string, size:number[], volume:number, material:string, qty:number, finish:string, need:string, words:string, picture?:string, price?:number, days?:number, sentAt?:number, sample?:boolean}} Quote */
export const STAGES = /** @type {[Stage,string][]} */ ([
  ["new", "To price"],
  ["ask", "Waiting for an answer"],
  ["sent", "Quoted"],
  ["won", "On the machines"],
  ["lost", "Not this time"],
]);
export const PROMISE = 24;
const HOUR = 36e5;
/** Working hours that have passed: Saturday and Sunday do not count. @param {number} from @param {number} to */
export function workHours(from, to) {
  let sum = 0;
  for (let t = from; t < to;) {
    const d = new Date(t);
    const end = Math.min(to, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime());
    if (d.getDay() % 6) sum += end - t;
    t = end;
  }
  return sum / HOUR;
}
/** Time left of the promise. @param {Quote} q @param {number} now */
export function left(q, now) {
  const h = PROMISE - workHours(q.at, now);
  const late = h < 0;
  const a = Math.abs(h);
  const text = a < 1 ? `${Math.max(1, Math.round(a * 60))} min` : `${Math.floor(a)} h`;
  return { hours: h, late, text: late ? `${text} late` : `${text} left` };
}
/** Least time left first. @param {Quote[]} list @param {number} now */
export const toPrice = (list, now) =>
  list.filter((q) => q.stage === "new").sort((a, b) => left(a, now).hours - left(b, now).hours);
/** What to ask before pricing, so the first email holds every question. @param {Pick<Quote,"material"|"qty"|"finish"|"need"|"size">} q */
export function missing(q) {
  const list = [];
  if (!q.size.length) list.push("A 3D file or a drawing");
  if (!q.material || q.material === "unsure")
    list.push("What the part does, so we can suggest a material");
  if (!q.qty) list.push("How many, now and per year");
  if (!q.need) list.push("The date you need it");
  if (q.finish === "unsure") list.push("Whether it will be seen, touched or painted");
  return list;
}
export const emailOk = (/** @type {string} */ v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
/** Share won of all that were decided. @param {Quote[]} list */
export function winRate(list) {
  const won = list.filter((q) => q.stage === "won").length;
  const done = won + list.filter((q) => q.stage === "lost").length;
  return done ? Math.round((won / done) * 100) : 0;
}
/** @param {number} now @returns {Quote[]} */
export function samples(now) {
  const one = (
    /** @type {number} */ no,
    /** @type {number} */ ago,
    /** @type {Partial<Quote>} */ more,
  ) =>
    /** @type {Quote} */ ({
      id: `s${no}`,
      no,
      at: now - ago * HOUR,
      stage: "new",
      who: "",
      firm: "",
      email: "buyer@example.com",
      part: "",
      size: [],
      volume: 0,
      material: "aluminium",
      qty: 1,
      finish: "none",
      need: "",
      words: "",
      sample: true,
      ...more,
    });
  return [
    one(1048, 1.2, {
      who: "Sample: Ana P.",
      firm: "Lab instruments",
      part: "Bearing housing",
      size: [150, 100, 32.5],
      volume: 261.5,
      qty: 12,
      finish: "anodize",
      need: "3 weeks",
      words: "Bore must take a 6810 bearing. The rest is not critical.",
    }),
    one(1047, 5, {
      who: "Sample: Joel K.",
      firm: "Packaging machinery",
      part: "Cam follower arm",
      size: [212, 64, 18],
      volume: 96,
      material: "stainless",
      qty: 40,
      finish: "none",
      need: "",
      words: "Same as last year, revision C.",
    }),
    one(1046, 9, {
      who: "Sample: Mira S.",
      firm: "Drone start-up",
      part: "Motor mount",
      size: [58, 58, 14],
      volume: 14,
      material: "unsure",
      qty: 6,
      finish: "unsure",
      need: "10 days",
      stage: "ask",
    }),
    one(1043, 52, {
      who: "Sample: Dev R.",
      firm: "Food equipment",
      part: "Nozzle block",
      size: [80, 60, 40],
      volume: 121,
      material: "stainless",
      qty: 25,
      need: "4 weeks",
      stage: "sent",
      price: 4850,
      days: 15,
      sentAt: now - 30 * HOUR,
    }),
    one(1041, 120, {
      who: "Sample: Kay L.",
      firm: "University lab",
      part: "Vacuum flange",
      size: [165, 165, 22],
      volume: 288,
      material: "stainless",
      qty: 2,
      need: "5 weeks",
      stage: "won",
      price: 1240,
      days: 10,
      sentAt: now - 100 * HOUR,
    }),
    one(1038, 210, {
      who: "Sample: Tom B.",
      firm: "Racing team",
      part: "Upright",
      size: [240, 130, 90],
      volume: 510,
      material: "titanium",
      qty: 4,
      need: "2 weeks",
      stage: "lost",
      price: 7900,
      days: 20,
      sentAt: now - 190 * HOUR,
    }),
  ];
}
