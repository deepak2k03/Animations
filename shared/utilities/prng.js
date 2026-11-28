/**
 * Deterministic Seeded PRNG (Mulberry32) so every randomized dataset is reproducible.
 */

/**
 * Generate a 32-bit unsigned integer seed.
 * @returns {number}
 */
export function randomSeed() {
  return (Math.floor(Math.random() * 0x100000000) >>> 0) || 1;
}

/**
 * Create a deterministic pseudo-random generator returning floats in [0, 1).
 * @param {number} [seed]
 * @returns {() => number}
 */
export function createSeededRng(seed = 1) {
  let state = (Number(seed) >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sample an inclusive integer in [min, max] using the provided RNG.
 * @param {() => number} rng
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randomInt(rng, min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi < lo) {
    throw new RangeError(`randomInt invalid range: [${min}, ${max}]`);
  }
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

/**
 * Non-mutating Fisher-Yates shuffle using a deterministic RNG.
 * @template T
 * @param {() => number} rng
 * @param {readonly T[]} items
 * @returns {T[]}
 */
export function shuffleWithRng(rng, items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Generate a deterministic array of integers.
 * @param {() => number} rng
 * @param {number} length
 * @param {number} [min=1]
 * @param {number} [max=99]
 * @param {{ unique?: boolean, sorted?: boolean }} [options]
 * @returns {number[]}
 */
export function randomIntArray(rng, length, min = 1, max = 99, options = {}) {
  const { unique = false, sorted = false } = options;
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  const count = Math.max(0, Math.floor(length));

  if (unique && hi - lo + 1 < count) {
    throw new RangeError(`Cannot pick ${count} unique integers from [${lo}, ${hi}]`);
  }

  let result;
  if (unique) {
    const picked = new Set();
    while (picked.size < count) {
      picked.add(randomInt(rng, lo, hi));
    }
    result = [...picked];
  } else {
    result = Array.from({ length: count }, () => randomInt(rng, lo, hi));
  }

  if (sorted) {
    result.sort((a, b) => a - b);
  }
  return result;
}
