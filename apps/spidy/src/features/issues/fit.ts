/** a page on a portrait phone is never shorter than `TOO_SHORT`: below it the words no longer fit */
const TOO_SHORT = 500,
  READABLE = 640,
  /* two pages side by side need a little more: a wide, short window scrolls instead of squeezing them */
  SPREAD_TOO_SHORT = 560;

/** The size of one page in a stage `w` by `h`. `scroll`: the page is taller than the stage and is scrolled */
export function pageBox(w: number, h: number, sideways: boolean) {
  if (sideways) {
    const pw = Math.round(Math.min(w, 540));
    return {pw, ph: Math.max(700, Math.round(pw * 1.45)), spread: false, scroll: true};
  }
  const spread = w >= 800 && w > h,
    ph = Math.round(Math.min(h, spread ? (w / 2) * 1.55 : w * 1.9, 900)),
    pw = Math.round(Math.min(spread ? w / 2 : w, ph * (spread ? 0.69 : 0.72), 600));
  if (!spread && ph < TOO_SHORT)
    return {pw: Math.round(Math.min(w, READABLE * 0.72)), ph: READABLE, spread: false, scroll: true};
  if (spread && ph < SPREAD_TOO_SHORT)
    return {pw: Math.round(Math.min(w / 2, READABLE * 0.69)), ph: READABLE, spread, scroll: true};
  return {pw, ph, spread, scroll: false};
}
