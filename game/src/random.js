// A small seeded generator (mulberry32) so a seed always builds the same Reach:
// the same starfield, the same asteroid belts, the same flare drift.

/** Create a generator from a 32-bit seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from `rand`. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** Pick one element of `items` from `rand`. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}
