/**
 * VOIDSLING IX — "SUNSET TIDE"
 * ============================================================================
 *
 * You are EMBER, a comet with a long orange tail, and the star system you were
 * born in is coming apart. There is no engine and no brake — only gravity.
 * Planets hang in the dark wearing thick gold rings; the closer your arc skims
 * one of those rings, the more speed you steal from it and the hotter your
 * score multiplier burns (a x16 ceiling, though the HUD is allowed to show x17
 * while a surge is carrying you). Between passes you hoover up bright white-gold
 * shards. You never, ever touch the dark: rocks, the void, anything unlit.
 *
 * THE SECOND SYSTEM — TIDE. Every twelve seconds the field inhales. Two seconds
 * of warning — a giant arrow plus a countdown banner — then three seconds in
 * which everything is dragged LEFT or RIGHT. During a surge a slingshot pass
 * pays double, shards drift with the current, rocks are pulled into your line,
 * and steering has to fight the pull. Press [T] to spend eight shards on a TIDE
 * RIDE: you stop fighting and swim with the water at 1.5x speed, banking +1
 * multiplier every second — but you cannot steer against the tide at all.
 *
 * THE LOOK — SUNSET SILHOUETTE. A dying sun sets over the collapsing system:
 * deep purple-black sky up top, a burning orange-red horizon band across the
 * bottom third, gold light pooling along it. Planets are solid BLACK SILHOUETTE
 * discs with thick, chunky GOLD RIM LIGHT — bold high-contrast shapes, never
 * thin wireframes. Shards are bright white-gold diamonds. Rocks are dark
 * silhouettes with red rims. EMBER is a big gold fireball dragging a long orange
 * flame trail. THE VOID KING is a black disc ringed in burning orange with a
 * gold accretion arc.
 *
 * THE HUD — deliberately a different anatomy from other entries. A TOP-CENTRE
 * score banner (wide gold band, SCORE huge, BEST tucked beneath). A LEFT-edge
 * vertical boss column: THE VOID KING, its HP pips, and NEXT phase stacked down
 * the edge. A RIGHT-edge vertical wave column: WAVE 6 OF 9, TIDEFALL, the timer,
 * NEXT WAVE IN. A BOTTOM resource strip: LIVES icons, HULL bar, SHARDS count,
 * TIDE countdown, and the control legend — [B] BURST 10, [O] ORBIT LOCK 5,
 * [T] TIDE RIDE 8. The middle of the frame belongs to the world.
 *
 * This file is the single source of truth for tuning: dimensions, step rate,
 * the saved run snapshot, the score ledger, wave names, boss and flare and tide
 * timings, planet placement, the sunset palette, and the cover rule. Nothing
 * here draws or simulates; it only describes.
 * ============================================================================
 */

/* ---------------------------------------------------------------------------
 * Frame
 * ------------------------------------------------------------------------ */

/** Logical playfield size in pixels. Everything is authored against this. */
export const FIELD = {
  width: 1280,
  height: 720,
};

/** Fixed simulation step (seconds). The sim runs at a locked 60 Hz. */
export const STEP = 1 / 60;

/* ---------------------------------------------------------------------------
 * Saved run snapshot — the "proof numbers"
 * ------------------------------------------------------------------------ */

/**
 * A mid-run snapshot used by the title screen, the HUD and the test harness.
 * `multiplier` (17) is allowed to exceed `maxMultiplier` (16) because a TIDE
 * RIDE can push the shown value one notch past the normal base ceiling.
 */
export const SAVE_STATE = {
  wave: 6,
  wavesTotal: 9,
  waveName: 'TIDEFALL',
  score: 52480,
  best: 55900,
  runs: 61,
  lives: 1,
  shards: 74,
  hull: 59,
  multiplier: 17,
  maxMultiplier: 16,
  bossHp: 3,
  bossHpMax: 5,
  timerSeconds: 29,
  tideDirection: 'RIGHT',
  tideCountdownSeconds: 2,
};

/* ---------------------------------------------------------------------------
 * Score ledger — must reconcile exactly to SAVE_STATE.score
 * ------------------------------------------------------------------------ */

/**
 * Where the 52,480 points came from, line by line. Order is presentation order
 * on the results card; the sum is the number above.
 */
export const LEDGER = [
  { label: 'SLINGSHOT CHAIN', amount: 15200 },
  { label: 'STAR SHARDS', amount: 11300 },
  { label: 'TIDE RIDES', amount: 8900 },
  { label: 'WAVE CLEARS', amount: 6200 },
  { label: 'BOSS DAMAGE', amount: 5400 },
  { label: 'FLARE DODGES', amount: 3600 },
  { label: 'ORBIT HARVESTS', amount: 1880 },
];

/**
 * Sum of every LEDGER line. Equals SAVE_STATE.score (52480) by construction —
 * if this drifts, one of the two numbers is wrong.
 * @returns {number}
 */
export function ledgerTotal() {
  return LEDGER.reduce((sum, line) => sum + line.amount, 0);
}

/* ---------------------------------------------------------------------------
 * Waves
 * ------------------------------------------------------------------------ */

/** The nine-wave arc, from first drift to dawn. Index 0 is wave 1. */
export const WAVE_NAMES = [
  'DRIFT',
  'SHOWER',
  'THE KING',
  'CROSSWIND',
  'ROCK STORM',
  'TIDEFALL',
  'FLARE RUN',
  'THE KING RETURNS',
  'DAWN',
];

/* ---------------------------------------------------------------------------
 * Boss
 * ------------------------------------------------------------------------ */

/** THE VOID KING: a black disc with an orange ring and a gold accretion arc. */
export const BOSS = {
  name: 'THE VOID KING',
  phases: ['PULL', 'SPIN', 'DEVOUR'],
  volleyRocks: 12,
  hpMax: 5,
};

/* ---------------------------------------------------------------------------
 * Solar flares
 * ------------------------------------------------------------------------ */

/** A flare telegraphs for 8s, then a pair of them arrives together. */
export const FLARES = {
  incoming: 2,
  countdownSeconds: 8,
};

/* ---------------------------------------------------------------------------
 * Tide
 * ------------------------------------------------------------------------ */

/**
 * The TIDE cycle: 12s period, 2s of warning, 3s of surge. Slingshot passes pay
 * double during a surge. A TIDE RIDE costs 8 shards, moves you at 1.5x along
 * the flow, and adds +1 multiplier per second while it lasts.
 */
export const TIDE = {
  cycleSeconds: 12,
  warnSeconds: 2,
  surgeSeconds: 3,
  slingshotPay: 2,
  rideCostShards: 8,
  rideSpeed: 1.5,
  rideMultPerSecond: 1,
};

/* ---------------------------------------------------------------------------
 * Planets — gravity rings to slingshot
 * ------------------------------------------------------------------------ */

/**
 * Three silhouetted worlds. `r` is the body radius, `ring` the outer radius of
 * the gravity ring where the slingshot is scored; `rim` is the rim-light colour.
 */
export const PLANETS = [
  { name: 'AURELIA', x: 330, y: 330, r: 86, ring: 150, rim: '#ffb347' },
  { name: 'CINNABAR', x: 900, y: 260, r: 74, ring: 132, rim: '#ff6b35' },
  { name: 'UMBRA', x: 880, y: 590, r: 55, ring: 105, rim: '#b388ff' },
];

/* ---------------------------------------------------------------------------
 * Palette — SUNSET SILHOUETTE
 * ------------------------------------------------------------------------ */

/** Every colour the game is allowed to use. */
export const COLOURS = {
  skyTop: '#1a0b2e',
  skyMid: '#3b115f',
  horizon: '#ff5e1a',
  horizonGlow: '#ffb347',
  gold: '#ffd166',
  ember: '#ffcf3f',
  shard: '#fff3b0',
  rock: '#241a2e',
  rockRim: '#ff3b30',
};

/* ---------------------------------------------------------------------------
 * Abilities and economy
 * ------------------------------------------------------------------------ */

/** [B] BURST — shard cost to detonate the ring around EMBER. */
export const BURST_COST = 10;

/** [O] ORBIT LOCK — shard cost to pin an orbit and harvest a planet. */
export const ORBIT_LOCK_COST = 5;

/** Hull points restored per shard spent on repairs. */
export const HULL_PER_SHARD = 1;

/* ---------------------------------------------------------------------------
 * Copy
 * ------------------------------------------------------------------------ */

/** The one rule that never changes, shown on the cover and the results card. */
export const COVER_RULE =
  'SLINGSHOT THE PLANETS — THE CLOSER, THE FASTER. EAT THE SHARDS. DO NOT TOUCH THE DARK.';

/* ---------------------------------------------------------------------------
 * Default export — the whole tuning table in one object
 * ------------------------------------------------------------------------ */

export default {
  FIELD,
  STEP,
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
};
