/** one colour for each power, in the order of `powers`: its thing in the web, the edge of its sign and its row's mark */
export const COLOURS = [0xf26a1b, 0x2f9e4b, 0xd4358a, 0x7c5ce6, 0x9fd6ff, 0xefb414, 0xc4202e];

export const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
