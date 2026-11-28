import { createSeededRng, randomIntArray, randomSeed } from '../utilities/prng.js';

/**
 * Generate reproducible array presets covering standard and edge-case test patterns.
 *
 * @param {'random' | 'sorted' | 'reverse' | 'nearly-sorted' | 'duplicates' | 'all-equal' | 'single' | 'empty' | 'negatives'} kind
 * @param {number} [length=8]
 * @param {{ min?: number, max?: number, seed?: number, sorted?: boolean, unique?: boolean }} [options]
 * @returns {{ values: number[], seed: number }}
 */
export function generatePresetArray(kind, length = 8, options = {}) {
  const {
    min = 2,
    max = 95,
    seed = randomSeed(),
    sorted = false,
    unique = false
  } = options;

  const rng = createSeededRng(seed);
  const n = Math.max(0, Math.floor(length));

  switch (kind) {
    case 'empty':
      return { values: [], seed };

    case 'single':
      return { values: [randomIntArray(rng, 1, min, max)[0]], seed };

    case 'all-equal': {
      const val = randomIntArray(rng, 1, min, max)[0];
      return { values: Array.from({ length: n }, () => val), seed };
    }

    case 'sorted':
      return {
        values: randomIntArray(rng, n, min, max, { unique, sorted: true }),
        seed
      };

    case 'reverse': {
      const asc = randomIntArray(rng, n, min, max, { unique, sorted: true });
      return { values: asc.reverse(), seed };
    }

    case 'nearly-sorted': {
      const arr = randomIntArray(rng, n, min, max, { unique, sorted: true });
      if (arr.length >= 4) {
        const mid = Math.floor(arr.length / 2);
        [arr[mid - 1], arr[mid]] = [arr[mid], arr[mid - 1]];
      }
      return { values: arr, seed };
    }

    case 'duplicates': {
      const poolSize = Math.max(2, Math.min(4, Math.ceil(n / 2)));
      const pool = randomIntArray(rng, poolSize, min, max, { unique: true });
      const arr = Array.from({ length: n }, (_, i) => pool[i % pool.length]);
      if (sorted) arr.sort((a, b) => a - b);
      return { values: arr, seed };
    }

    case 'negatives': {
      const arr = randomIntArray(rng, n, -45, 45, { unique, sorted });
      return { values: arr, seed };
    }

    case 'random':
    default:
      return {
        values: randomIntArray(rng, n, min, max, { unique, sorted }),
        seed
      };
  }
}
