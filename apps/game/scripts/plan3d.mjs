// Prints the 3D world's layered plan (landscape, roads, bridges, structures, vegetation, props) and every place where the
// layers disagree. Exits non-zero if there is anything wrong.   node scripts/plan3d.mjs
import { plan } from '../src/game/world/plan.js';
const layers = plan(); let bad = 0;
for (const l of layers) {
  console.log(`${l.name}: ${l.what} (${l.items} items)`);
  for (const i of l.issues.slice(0, 40)) console.log('   x ' + i);
  if (l.issues.length > 40) console.log(`   ... and ${l.issues.length - 40} more`);
  bad += l.issues.length;
}
console.log(bad ? `\n${bad} problem(s)` : '\nall layers agree');
process.exit(bad ? 1 : 0);
