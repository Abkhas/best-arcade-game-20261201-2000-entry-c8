// parse-config.mjs — read the game's single source of truth (game/src/config.js
// and the posed shot worlds from game/src/shots.js) and write it out as plain
// JSON for the screenshot renderer. One job: bridge the ES module game to the
// Python renderer, so the shots can never drift from the tuning numbers or
// the posed frames. Run: node tools/parse-config.mjs [out.json]
// (default: render-manifest.json next to this file's parent).

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FIELD,
  SAVE_STATE,
  LEDGER,
  ledgerTotal,
  WAVE_NAMES,
  BOSS,
  FLARES,
  TIDE,
  PLANETS,
  COLOURS,
  BURST_COST,
  ORBIT_LOCK_COST,
  HULL_PER_SHARD,
  COVER_RULE,
} from '../game/src/config.js';
import { shotWorld } from '../game/src/shots.js';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(here, '..', 'render-manifest.json');

// JSON-safe copy of a world: drop the RNG instance and any functions.
function plainWorld(world) {
  return JSON.parse(JSON.stringify(world, (key, value) => {
    if (key === 'rng') return undefined;
    if (typeof value === 'function') return undefined;
    return value;
  }));
}

const manifest = {
  FIELD,
  SAVE_STATE,
  LEDGER,
  ledgerTotal: ledgerTotal(),
  WAVE_NAMES,
  BOSS,
  FLARES,
  TIDE,
  PLANETS,
  COLOURS,
  BURST_COST,
  ORBIT_LOCK_COST,
  HULL_PER_SHARD,
  COVER_RULE,
  shots: [
    { name: '01-cover.jpg', shot: 'cover', world: plainWorld(shotWorld('cover')) },
    { name: '02-pick.jpg', shot: 'pick', world: plainWorld(shotWorld('pick')) },
    { name: '03-gameover.jpg', shot: 'gameover', world: plainWorld(shotWorld('gameover')) },
    { name: '04-tide.jpg', shot: 'tide', world: plainWorld(shotWorld('tide')) },
  ],
};

writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote ${out}`);
