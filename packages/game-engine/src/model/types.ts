export type Suit = 'HEARTS' | 'DIAMONDS' | 'CLUBS' | 'SPADES' | 'JOKER';

/** 0 = Comodín, 1 = As, 2..10 = número, 11 = J, 12 = Q, 13 = K */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
  readonly deckIndex: 0 | 1;
}

export type GameMode = 'CLASSIC' | 'TURBO';
export type ScoringMode = 'CLASSIC' | 'TURBO';

export type MeldKind = 'TRIO' | 'RUN' | 'DIRTY_RUN' | 'ROYAL_RUN';

export interface ContractRequirement {
  readonly kind: MeldKind;
  readonly exactLength: number;
}

export interface ContractDefinition {
  readonly roundNumber: number;
  readonly id: string;
  readonly label: string;
  readonly requirements: readonly ContractRequirement[];
  readonly cardsPerPlayer: number;
  readonly allowJokers: boolean;
}

export type ActionCardType =
  | 'DESCARGA'
  | 'ATRACO'
  | 'INTERCAMBIO'
  | 'ESCUDO'
  | 'REVERSA'
  | 'BOMBA'
  | 'VISION'
  | 'CAMBIAZO'
  | 'REMEZON';

export type GamePhase =
  | 'LOBBY'
  | 'REVIEW_PHASE'
  | 'TURN_WAIT_DRAW'
  | 'TURN_PLAYING'
  | 'ROUND_SCORING'
  | 'MATCH_FINISHED';

export interface SeededRng {
  /** Devuelve un entero sin signo determinista de 32 bits [0, 2^32 - 1] */
  nextUint32(): number;
  /** Devuelve un entero determinista en [0, maxExclusive - 1] */
  nextInt(maxExclusive: number): number;
}
