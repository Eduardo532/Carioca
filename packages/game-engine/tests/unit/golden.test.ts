import { describe, expect, it } from 'vitest';
import {
  CLASSIC_CONTRACTS,
  TURBO_CONTRACTS,
  calculateHandPoints,
  createMatch,
  createSeededRng,
  findContractMelds,
  isJoker,
  reduceGameState,
  validateContractMeld,
  validateLayOff,
  validateMeldByKind,
  type ActionCardType,
  type Card,
  type GameState,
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
import turboContractsGolden from '../golden/turbo-contracts.golden.json' with { type: 'json' };
import turboActionsGolden from '../golden/turbo-actions.golden.json' with { type: 'json' };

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

describe('Golden Tests JSON — turbo-contracts', () => {
  for (const tc of turboContractsGolden.cases) {
    it(tc.name, () => {
      const contract = TURBO_CONTRACTS.find((c) => c.roundNumber === tc.roundNumber)!;
      const groups = tc.groups.map((group) => group.map(parseCardId));
      const result = validateContractMeld(contract, groups);
      expect(result.valid).toBe(tc.expectedValid);
    });
  }
});

describe('Golden Tests JSON — turbo-actions', () => {
  for (const tc of turboActionsGolden.cases) {
    it(tc.name, () => {
      const rng = createSeededRng(777);
      const created = createMatch(
        {
          mode: 'TURBO',
          scoringMode: 'TURBO',
          roundNumbers: [1],
          turnTimeSeconds: 45,
          jokersPerDeckPair: 4,
          turbo: { initialCards: 11, actionCardsEnabled: true, blindStealEnabled: true },
        },
        [
          { id: 'p1', name: 'Actor', isBot: false },
          { id: 'p2', name: 'Target', isBot: false },
          { id: 'p3', name: 'Other', isBot: false },
        ],
        rng,
      );

      const actionId = 'act-golden-1';
      const actionType = tc.actionType as ActionCardType;
      const state: GameState = {
        ...created.state,
        phase: tc.phase as GameState['phase'],
        activePlayerIndex: 0,
        actionUsedThisTurn: 'actionUsedThisTurn' in tc ? Boolean(tc.actionUsedThisTurn) : false,
        players: created.state.players.map((p, idx) => {
          if (idx === 0) {
            return {
              ...p,
              actionCards: [{ id: actionId, type: actionType }],
              hasShield: 'actorHasShield' in tc ? Boolean(tc.actorHasShield) : false,
            };
          }
          if (idx === 1) {
            return {
              ...p,
              hasShield: 'targetHasShield' in tc ? Boolean(tc.targetHasShield) : false,
            };
          }
          return p;
        }),
      };

      const actorHandBefore = state.players[0]!.hand.length;
      const targetHandBefore = state.players[1]!.hand.length;
      const discardBefore = state.discardPile.length;

      const discardCardIds =
        'discardCount' in tc && typeof tc.discardCount === 'number'
          ? state.players[0]!.hand.slice(0, tc.discardCount).map((c) => c.id)
          : undefined;

      const res = reduceGameState(
        state,
        {
          type: 'PLAY_ACTION_CARD',
          playerId: 'p1',
          actionCardId: actionId,
          targetPlayerId: 'p2',
          targetCardIndex: 'targetCardIndex' in tc ? tc.targetCardIndex : undefined,
          discardCardIds,
        },
        rng,
      );

      expect(res.ok).toBe(tc.expectedOk);
      if (!res.ok) {
        if ('expectedError' in tc && tc.expectedError) {
          expect(res.error.code).toBe(tc.expectedError);
        }
        return;
      }

      if ('expectedEvent' in tc && tc.expectedEvent) {
        expect(res.events.some((e) => e.type === tc.expectedEvent)).toBe(true);
      }
      if ('expectedActorShield' in tc && tc.expectedActorShield !== undefined) {
        expect(res.state.players[0]!.hasShield).toBe(tc.expectedActorShield);
      }
      if ('expectedTargetSkip' in tc && tc.expectedTargetSkip !== undefined) {
        expect(res.state.players[1]!.skipNextTurn).toBe(tc.expectedTargetSkip);
      }
      if ('expectedTargetShieldAfter' in tc && tc.expectedTargetShieldAfter !== undefined) {
        expect(res.state.players[1]!.hasShield).toBe(tc.expectedTargetShieldAfter);
      }
      if ('expectedActorHandDelta' in tc && tc.expectedActorHandDelta !== undefined) {
        expect(res.state.players[0]!.hand.length - actorHandBefore).toBe(tc.expectedActorHandDelta);
      }
      if ('expectedTargetHandDelta' in tc && tc.expectedTargetHandDelta !== undefined) {
        expect(res.state.players[1]!.hand.length - targetHandBefore).toBe(
          tc.expectedTargetHandDelta,
        );
      }
      if ('expectedDiscardDelta' in tc && tc.expectedDiscardDelta !== undefined) {
        expect(res.state.discardPile.length - discardBefore).toBe(tc.expectedDiscardDelta);
      }
      if ('expectedDiscardSizeAfter' in tc && tc.expectedDiscardSizeAfter !== undefined) {
        expect(res.state.discardPile.length).toBe(tc.expectedDiscardSizeAfter);
      }
      if ('expectedDirection' in tc && tc.expectedDirection !== undefined) {
        expect(res.state.turnDirection).toBe(tc.expectedDirection);
      }
      if ('expectedVisionCount' in tc && tc.expectedVisionCount !== undefined) {
        expect(res.state.visionPeek?.cards.length).toBe(tc.expectedVisionCount);
      }
    });
  }
});
