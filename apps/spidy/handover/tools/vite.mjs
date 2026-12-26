import base from '/Users/ameghts/Documents/GitHub/amegh.me/apps/spidy/vite.realistic.config.ts';
const here = import.meta.dirname + '/out/';
export default {...base, root: '/Users/ameghts/Documents/GitHub/amegh.me/apps/spidy', cacheDir: here + 'cache', server: {port: 8801, strictPort: true, hmr: false}};
