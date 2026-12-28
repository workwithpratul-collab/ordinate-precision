// The film of the cut, in six parts. from is the first frame of each.
export const FRAMES = 271;
export const STEPS = [
  { from: 0, tab: "Face the top", say: "First a flat face. Every size is measured from it." },
  { from: 52, tab: "Cut the outside", say: "The outside comes in to your line, and not past it." },
  {
    from: 119,
    tab: "Open the pocket",
    say: "The pocket takes out weight and leaves the strength.",
  },
  {
    from: 158,
    tab: "Bore the seat",
    say: "The bearing sits here. This is the size that has to be right.",
  },
  {
    from: 200,
    tab: "Slot and holes",
    say: "Four bolt holes, ten small ones, and the part never leaves the vise.",
  },
  { from: 246, tab: "Blow it clean", say: "Clean, and ready to be measured." },
];
/** @param {number} frame */
export const stepAt = (frame) => STEPS.reduce((k, s, i) => (frame >= s.from ? i : k), 0);
/** The middle of a step, where its work is plain to see. @param {number} i */
export const middle = (i) =>
  i === STEPS.length - 1
    ? FRAMES - 1
    : Math.round(STEPS[i].from + (STEPS[i + 1].from - STEPS[i].from) * 0.72);
