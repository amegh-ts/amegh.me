/** the saved picture's name. Letters, their vowel signs and numbers of any script stay; the rest becomes a dash */
export function fileName(title: string) {
  const slug = title
    .normalize('NFC')
    .toLowerCase()
    /* the two joiners shape letters in Indian scripts */
    .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d]+/gu, '-')
    .replace(/^[-\p{M}\u200c\u200d]+|-+$/gu, '');
  return `${/[\p{L}\p{N}]/u.test(slug) ? slug : 'my'}-comic-cover.png`;
}
