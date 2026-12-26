/* links that leave the site open in a new tab. The main site is the way back, so it stays in this one */
const HOME = /^https?:\/\/(www\.)?amegh\.me(?=[/?#]|$)/;

export const outside = (href: string) =>
  /^https?:\/\//.test(href) && !HOME.test(href) ? {target: '_blank', rel: 'noopener noreferrer'} : {};
