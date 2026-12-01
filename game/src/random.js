// EMBERHOLLOW — deterministic random numbers.
// Every random choice in the game comes from here, seeded once per run,
// so a fixed seed always grows the same valley. The only nondeterminism
// allowed is the seed itself (from the clock for a normal run, from the
// URL for a screenshot staging).

// mulberry32: a small, fast, well-behaved seeded PRNG.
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

// A tiny helper bag around one PRNG function.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
    // One element of an array.
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    // Angle in radians, uniform over the circle.
    angle() {
      return next() * Math.PI * 2;
    },
  };
}
