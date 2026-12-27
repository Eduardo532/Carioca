import type { SeededRng } from '../model/types.js';

/**
 * Mulberry32 determinista en aritmética entera de 32 bits.
 * Fácil de portar bit-a-bit a Kotlin usando UInt.
 */
export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  const nextInt = (maxExclusive: number): number => {
    if (maxExclusive <= 0) {
      throw new RangeError(`maxExclusive must be > 0, got ${maxExclusive}`);
    }
    return nextUint32() % maxExclusive;
  };

  return { nextUint32, nextInt };
}
