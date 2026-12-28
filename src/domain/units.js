// Every size on the site can be read in inches or millimetres.
/** @typedef {"in"|"mm"} Unit */
/** Drawing style: inches to three places, millimetres to two at most. @param {number} mm @param {Unit} unit @param {number} [places] places in millimetres */
export function size(mm, unit, places = 1) {
  return unit === "in" ? (mm / 25.4).toFixed(places + 2) : mm.toFixed(places);
}
/** @param {number} mm @param {Unit} unit @param {number} [places] */
export const sized = (mm, unit, places) => `${size(mm, unit, places)} ${unit}`;
/** Round sizes for machines: no false accuracy. @param {number} mm @param {Unit} unit */
export const about = (mm, unit) =>
  unit === "in" ? String(Math.round((mm / 25.4) * 2) / 2) : String(Math.round(mm));
/** @param {number} cm3 @param {number} density g/cm³ @param {Unit} unit */
export function weight(cm3, density, unit) {
  const g = cm3 * density;
  if (unit === "in") {
    const lb = g / 453.592;
    return lb < 0.1 ? `${(lb * 16).toFixed(2)} oz` : `${lb.toFixed(2)} lb`;
  }
  return g < 1000 ? `${g < 10 ? g.toFixed(1) : Math.round(g)} g` : `${(g / 1000).toFixed(2)} kg`;
}
