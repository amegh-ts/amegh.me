/* the few browser things the 3D code asks for while it loads */
Object.assign(globalThis, {
  matchMedia: () => ({matches: false, addEventListener() {}}),
});
