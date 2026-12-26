/* the address that failed, made safe to show, and the universe it is filed under.
   The path is typed by whoever sends the link: it only ever goes to textContent. */

const LIMIT = 90;
/* control characters and the invisible ones that reorder or hide text */
const UNSEEN = /[\p{Cc}\p{Cf}\u2028\u2029]/gu;

export function shownPath(pathname: string) {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    /* a stray % stays as it was typed */
  }
  const letters = [...path.replace(UNSEEN, '')];
  if (letters.length <= LIMIT) return letters.join('');
  return `${letters.slice(0, LIMIT - 20).join('')}…${letters.slice(-19).join('')}`;
}

/** the same address is always filed under the same number (FNV-1a) */
export function universeOf(pathname: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < pathname.length; i++) hash = Math.imul(hash ^ pathname.charCodeAt(i), 0x01000193);
  return `Universe 404-${String((hash >>> 0) % 10000).padStart(4, '0')}`;
}
