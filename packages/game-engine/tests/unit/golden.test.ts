import { describe, expect, it } from 'vitest';
import {
  CLASSIC_CONTRACTS,
  calculateHandPoints,
  findContractMelds,
  isJoker,
  validateContractMeld,
  validateLayOff,
  validateMeldByKind,
  type Card,
  type LayOffSide,
  type MeldKind,
  type Rank,
  type RegularSuit,
  type ScoringMode,
  type TableMeld,
} from '../../src/index.js';
import meldsGolden from '../golden/classic-melds.golden.json' with { type: 'json' };
import contractsGolden from '../golden/classic-contracts.golden.json' with { type: 'json' };
import layoffGolden from '../golden/classic-layoff.golden.json' with { type: 'json' };
import solverGolden from '../golden/classic-solver.golden.json' with { type: 'json' };
import scoringGolden from '../golden/classic-scoring.golden.json' with { type: 'json' };

const CODE_TO_SUIT: Record<string, RegularSuit> = {
  H: 'HEARTS',
  D: 'DIAMONDS',
  C: 'CLUBS',
  S: 'SPADES',
};

function parseCardId(id: string): Card {
  const parts = id.split('-');
  const deckIndex = Number(parts[0]) as 0 | 1;
  const suitCode = parts[1]!;
  if (suitCode === 'JK') {
    return { id, suit: 'JOKER', rank: 0, deckIndex };
  }
  const suit = CODE_TO_SUIT[suitCode];
  if (!suit) throw new Error(`Pinta desconocida en fixture: ${id}`);
  const rank = Number(parts[2]) as Rank;
  return { id, suit, rank, deckIndex };
}

describe('Golden Tests JSON — classic-melds', () => {
  for (const tc of meldsGolden.cases) {
    it(tc.name, () => {
      const cards = tc.cards.map(parseCardId);
      const result = validateMeldByKind(tc.kind as MeldKind, cards, {
        allowJokers: 'allowJokers' in tc ? tc.allowJokers : true,
        exactLength: 'exactLength' in tc ? tc.exactLength : undefined,
        preferredSide: 'preferredSide' in tc ? (tc.preferredSide as LayOffSide) : undefined,
      });

      expect(result.valid).toBe(tc.expectedValid);
      if (result.valid && 'expectedResolvedRanks' in tc && tc.expectedResolvedRanks) {
        expect(result.resolvedRanks).toEqual(tc.expectedResolvedRanks);
      }
    });
  }
});

describe('Golden Tests JSON — classic-contracts', () => {
  for (const tc of contractsGolden.cases) {
    it(tc.name, () => {
      const contract = CLASSIC_CONTRACTS.find((c) => c.roundNumber === tc.roundNumber)!;
      const groups = tc.groups.map((group) => group.map(parseCardId));
      const result = validateContractMeld(contract, groups);
      expect(result.valid).toBe(tc.expectedValid);
    });
  }
});

describe('Golden Tests JSON — classic-layoff', () => {
  for (const tc of layoffGolden.cases) {
    it(tc.name, () => {
      const meldCards = tc.meldCards.map(parseCardId);
      const baseValidation = validateMeldByKind(tc.meldKind as MeldKind, meldCards, {
        allowJokers: true,
      });
      expect(baseValidation.valid).toBe(true);
      if (!baseValidation.valid) return;

      const tableMeld: TableMeld = {
        id: 'meld-test-1',
        ownerId: 'p1',
        kind: baseValidation.kind,
        suit: baseValidation.kind === 'TRIO' ? null : baseValidation.suit,
        trioRank: baseValidation.kind === 'TRIO' ? baseValidation.rank : null,
        cards: baseValidation.orderedCards,
        resolvedRanks: baseValidation.resolvedRanks,
      };

      const cardToAdd = parseCardId(tc.cardToAdd);
      const result = validateLayOff(tableMeld, cardToAdd, {
        preferredSide: 'preferredSide' in tc ? (tc.preferredSide as LayOffSide) : 'AUTO',
      });

      expect(result.valid).toBe(tc.expectedValid);
      if (result.valid && 'expectedResolvedRanks' in tc && tc.expectedResolvedRanks) {
        expect(result.updatedResolvedRanks).toEqual(tc.expectedResolvedRanks);
      }
    });
  }
});

describe('Golden Tests JSON — classic-solver (Ayuda)', () => {
  for (const tc of solverGolden.cases) {
    it(tc.name, () => {
      const contract = CLASSIC_CONTRACTS.find((c) => c.roundNumber === tc.roundNumber)!;
      const hand = tc.hand.map(parseCardId);
      const solution = findContractMelds(hand, contract);

      if (!tc.expectedFound) {
        expect(solution).toBeNull();
        return;
      }

      expect(solution).not.toBeNull();
      if (!solution) return;

      const check = validateContractMeld(contract, solution);
      expect(check.valid).toBe(true);
      if (check.valid && 'expectedMaxJokers' in tc && tc.expectedMaxJokers !== undefined) {
        const jokersUsed = solution.flat().filter(isJoker).length;
        expect(jokersUsed).toBeLessThanOrEqual(tc.expectedMaxJokers);
      }
    });
  }
});

describe('Golden Tests JSON — classic-scoring', () => {
  for (const tc of scoringGolden.cases) {
    it(tc.name, () => {
      const cards = tc.cards.map(parseCardId);
      expect(calculateHandPoints(cards, tc.scoringMode as ScoringMode)).toBe(tc.expectedPoints);
    });
  }
});
