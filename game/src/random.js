// random.js — tiny deterministic RNG helpers for the arcade game.
// Everything here is seedable so runs can be replayed exactly: same seed,
// same sequence of numbers, same game. mulberry32 is a fast 32-bit PRNG
// with decent statistical quality for gameplay (not for crypto).

/**
 * Create a seeded generator. Returns a function producing floats in [0, 1).
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convenience wrapper around mulberry32 with game-friendly helpers. */
export class Rng {
  /** @param {number} [seed] defaults to the current time when omitted */
  constructor(seed = Date.now()) {
    this._next = mulberry32(seed);
  }

  /** Float in [0, 1). */
  next() {
    return this._next();
  }

  /** Integer in [min, max], both ends inclusive. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Float in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }

  /** Random element from a non-empty array. */
  pick(arr) {
    return arr[this.int(0, arr.length - 1)];
  }
}
