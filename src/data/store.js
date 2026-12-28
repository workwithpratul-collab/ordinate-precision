// Requests live in this browser only. A real shop swaps this file for calls to its own server.
import { samples } from "../domain/quotes.js";
const KEY = "ordinate.quotes";
/** @typedef {import("../domain/quotes.js").Quote} Quote */
/** @returns {Quote[]} */
export function readQuotes() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(raw) && raw.every((q) => typeof q?.id === "string" && Array.isArray(q.size)))
      return raw;
  } catch {
    // Storage may be blocked or damaged. Start fresh.
  }
  const fresh = samples(Date.now());
  saveQuotes(fresh);
  return fresh;
}
/** @param {Quote[]} list */
export function saveQuotes(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // The board still works for this visit.
  }
}
export function clearQuotes() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}
