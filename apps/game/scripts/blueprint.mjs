// Prints every overlap on the map. See src/lobby/blueprint.js.
//   node scripts/blueprint.mjs
import { blueprint, describe } from '../src/lobby/blueprint.js';

const bp = blueprint();
console.log(`${bp.items.length} placed objects, ${bp.roads.length} road segments, ${bp.overlaps.length} overlap(s)`);
for (const o of bp.overlaps) console.log(' - ' + describe(o));
process.exit(bp.overlaps.length ? 1 : 0);
