// Emberfall — Survive the Ashen Vale
// random.js — a small seeded random generator so a world, a night and a
// screenshot can be reproduced exactly from one seed.

// mulberry32: a tiny, fast, well-behaved seeded PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  // Float in [0, 1).
  float() {
    return this.next();
  }
  // Float in [min, max).
  range(min, max) {
    return min + this.next() * (max - min);
  }
  // Integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  // One element of an array.
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }
  // True with the given probability.
  chance(p) {
    return this.next() < p;
  }
}
