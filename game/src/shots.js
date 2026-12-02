// shots.js — the four frozen screenshot frames for VOIDSLING IX "SUNSET
// TIDE". One job: build a world state for a named shot (cover / pick /
// gameover / tide) that the renderer draws once, never stepped, so the cover
// is byte-identical on every render. Every shot carries the same save state
// (SAVE_STATE): one run, seen from four moments.
//
// The shots are built on the seeded world and then posed by hand: the ember
// mid-slingshot off AURELIA on the cover, the tide surge in full pull on the
// tide shot, the planet-hit game over on the third. Nothing here is random
// after the seed, so two renders of the same shot are identical.

import { SAVE_STATE, PLANETS } from './config.js';
import { createWorld } from './world.js';

/** Fixed shard scatter for the shots: bright diamonds across the field. */
const SHOT_SHARDS = [
  [230, 200], [300, 160], [380, 240], [470, 170], [560, 230], [700, 150],
  [780, 220], [830, 200], [980, 230], [1060, 180], [1120, 260], [250, 420],
  [340, 470], [760, 420], [840, 470], [980, 420], [1080, 470], [180, 540],
  [280, 590], [720, 560], [900, 590], [1150, 560], [620, 300], [1020, 340],
];

/** Fixed rock drift for the shots: dark silhouettes with red rims. */
const SHOT_ROCKS = [
  { x: 250, y: 300, r: 14 }, { x: 560, y: 360, r: 12 }, { x: 820, y: 330, r: 16 },
  { x: 1020, y: 430, r: 13 }, { x: 180, y: 480, r: 11 }, { x: 700, y: 540, r: 15 },
  { x: 1120, y: 380, r: 12 }, { x: 430, y: 420, r: 13 },
];

/** Pose the world for a shot: shards, rocks, ember, tide, events. */
function pose(world, opts) {
  world.score = SAVE_STATE.score;
  world.best = SAVE_STATE.best;
  world.runs = SAVE_STATE.runs;
  world.lives = SAVE_STATE.lives;
  world.shards = SAVE_STATE.shards;
  world.hull = SAVE_STATE.hull;
  world.multiplier = SAVE_STATE.multiplier;
  world.bossHp = SAVE_STATE.bossHp;
  world.bossPhase = opts.bossPhase ?? 'PULL';
  world.wave = SAVE_STATE.wave;
  world.waveTime = SAVE_STATE.timerSeconds;
  world.tide = {
    phase: opts.tidePhase ?? 'warn',
    t: opts.tideT ?? SAVE_STATE.tideCountdownSeconds,
    direction: SAVE_STATE.tideDirection,
    riding: opts.riding ?? false,
  };
  world.shardsArr = SHOT_SHARDS.map(([x, y]) => ({ x, y, vx: 0, vy: 0, taken: false }));
  world.rocks = SHOT_ROCKS.map((r) => ({ ...r, vx: 0, vy: 0, spin: 0.4 }));
  world.flares = [
    { x: 240, y: 180, dx: 1, dy: 1, t: 8, live: 0 },
    { x: 1040, y: 170, dx: -1, dy: 1, t: 8, live: 0 },
  ];
  world.ember = {
    x: opts.ember.x,
    y: opts.ember.y,
    vx: 0,
    vy: 0,
    angle: opts.ember.angle ?? 0.6,
    trail: opts.trail ?? [],
  };
  world.events = opts.events ?? world.events;
  world.gameOver = opts.gameOver ?? null;
  return world;
}

/** An arc of trail points behind the ember, for the flame tail. */
function arcTrail(cx, cy, n = 18) {
  const pts = [];
  for (let i = n; i >= 1; i--) {
    pts.push({ x: cx - i * 14, y: cy + i * 7 - Math.sin(i * 0.4) * 12 });
  }
  return pts;
}

/**
 * Build the frozen world for a named shot. 'cover' | 'pick' | 'gameover' |
 * 'tide'. The pick shot reuses the cover pose (the overlay draws over it).
 */
export function shotWorld(shot) {
  const world = createWorld(1);
  if (shot === 'gameover') {
    return pose(world, {
      bossPhase: 'SPIN',
      tidePhase: 'calm',
      tideT: 7,
      ember: { x: 330, y: 330, angle: 0.9 },
      trail: arcTrail(330, 330, 10),
      events: ['PLANET HIT — AURELIA', 'HULL 59% — 1 LIFE LEFT'],
      gameOver: { reason: 'PLANET HIT' },
    });
  }
  if (shot === 'tide') {
    // The surge in full pull: rocks dragged into a line, shards streaming,
    // ember riding the tide with the flame trail stretched behind it.
    const tideWorld = pose(world, {
      bossPhase: 'PULL',
      tidePhase: 'surge',
      tideT: 2,
      riding: true,
      ember: { x: 700, y: 300, angle: 0.1 },
      trail: arcTrail(700, 300, 22),
      events: ['TIDE SURGE! -> x2 SLINGSHOT', 'TIDE RIDE +1 MULT (x17)', 'SLINGSHOT! x17 — CINNABAR'],
    });
    tideWorld.rocks = [
      { x: 300, y: 360, r: 14, vx: 0, vy: 0, spin: 0.4 },
      { x: 380, y: 360, r: 12, vx: 0, vy: 0, spin: 0.4 },
      { x: 460, y: 360, r: 16, vx: 0, vy: 0, spin: 0.4 },
      { x: 540, y: 360, r: 13, vx: 0, vy: 0, spin: 0.4 },
      { x: 900, y: 430, r: 13, vx: 0, vy: 0, spin: 0.4 },
      { x: 1000, y: 380, r: 12, vx: 0, vy: 0, spin: 0.4 },
    ];
    tideWorld.shardsArr = SHOT_SHARDS.map(([x, y], i) => ({
      x: x + (i % 2 === 0 ? 26 : -26),
      y,
      vx: 0,
      vy: 0,
      taken: false,
    }));
    return tideWorld;
  }
  // Cover (and pick): ember mid-slingshot off AURELIA, tide warning up.
  return pose(world, {
    bossPhase: 'PULL',
    tidePhase: 'warn',
    tideT: SAVE_STATE.tideCountdownSeconds,
    ember: { x: 430, y: 280, angle: 0.6 },
    trail: arcTrail(430, 280, 18),
    events: ['SLINGSHOT! x17 — AURELIA', 'TIDE SURGE IN 2s ->', 'SHARD +850'],
  });
}

/** The four shot names, in order: the first by name is the cover. */
export const SHOT_NAMES = ['cover', 'pick', 'gameover', 'tide'];

/** The planet list, re-exported for the screenshot tool. */
export { PLANETS };
