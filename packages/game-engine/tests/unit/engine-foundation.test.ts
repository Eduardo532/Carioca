import { describe, expect, it } from 'vitest';
import {
  CLASSIC_CONTRACTS,
  CLASSIC_PRESETS,
  TURBO_CONTRACTS,
  TURBO_PRESETS,
  createSeededRng,
} from '../../src/index.js';

describe('@carioca/game-engine foundation', () => {
  it('defines all 10 Clásico contracts and disables jokers on rounds 9-10', () => {
    expect(CLASSIC_CONTRACTS).toHaveLength(10);
    expect(CLASSIC_CONTRACTS[8]?.allowJokers).toBe(false);
    expect(CLASSIC_CONTRACTS[8]?.cardsPerPlayer).toBe(13);
    expect(CLASSIC_CONTRACTS[9]?.allowJokers).toBe(false);
    expect(CLASSIC_CONTRACTS[9]?.cardsPerPlayer).toBe(13);
    expect(CLASSIC_PRESETS.RAPIDA).toEqual([1, 2, 9]);
  });

  it('defines all 9 Turbo contracts and Express preset', () => {
    expect(TURBO_CONTRACTS).toHaveLength(9);
    expect(TURBO_CONTRACTS[7]?.requirements).toEqual([{ kind: 'RUN', exactLength: 7 }]);
    expect(TURBO_CONTRACTS[8]?.requirements).toEqual([{ kind: 'RUN', exactLength: 8 }]);
    expect(TURBO_PRESETS.EXPRESS).toEqual([1, 3, 5, 7, 9]);
  });

  it('produces reproducible sequences from SeededRng', () => {
    const rngA = createSeededRng(12345);
    const rngB = createSeededRng(12345);
    const seqA = [rngA.nextUint32(), rngA.nextUint32(), rngA.nextInt(52)];
    const seqB = [rngB.nextUint32(), rngB.nextUint32(), rngB.nextInt(52)];
    expect(seqA).toEqual(seqB);
  });
});
