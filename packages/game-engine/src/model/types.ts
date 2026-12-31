export type Suit = 'HEARTS' | 'DIAMONDS' | 'CLUBS' | 'SPADES' | 'JOKER';
export type RegularSuit = 'HEARTS' | 'DIAMONDS' | 'CLUBS' | 'SPADES';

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
export type LayOffSide = 'START' | 'END' | 'AUTO';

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

export const ALL_ACTION_CARD_TYPES: readonly ActionCardType[] = [
  'DESCARGA',
  'ATRACO',
  'INTERCAMBIO',
  'ESCUDO',
  'REVERSA',
  'BOMBA',
  'VISION',
  'CAMBIAZO',
  'REMEZON',
];

export const SHIELD_BLOCKABLE_ACTIONS: readonly ActionCardType[] = [
  'DESCARGA',
  'ATRACO',
  'INTERCAMBIO',
  'BOMBA',
];

export interface ActionCard {
  readonly id: string;
  readonly type: ActionCardType;
}

export interface TurboConfig {
  readonly initialCards: 9 | 10 | 11 | 12;
  readonly actionCardsEnabled: boolean;
  readonly blindStealEnabled: boolean;
}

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

export interface TableMeld {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: MeldKind;
  readonly suit: RegularSuit | null;
  readonly trioRank: Rank | null;
  readonly cards: readonly Card[];
  /** Rangos resueltos en orden visual (los comodines toman el rango que cubren) */
  readonly resolvedRanks: readonly number[];
}

export interface PlayerStagingProgress {
  readonly filled: number;
  readonly total: number;
}

export interface PlayerState {
  readonly id: string;
  readonly name: string;
  readonly isBot: boolean;
  readonly hand: readonly Card[];
  readonly hasMelded: boolean;
  /** Número de turnos completados en la ronda cuando el jugador se bajó */
  readonly meldedOnTurnNumber: number | null;
  readonly isReadyForRound: boolean;
  readonly totalScore: number;
  readonly roundScores: readonly number[];
  readonly stagingProgress: PlayerStagingProgress;
  // Estado específico de Modo Turbo (vacío/inactivo en Clásico)
  readonly actionCards: readonly ActionCard[];
  readonly hasShield: boolean;
  readonly skipNextTurn: boolean;
  readonly blindStealsUsedThisRound: number;
  readonly lastBlindStealTargetId: string | null;
}

export interface RoundScoreEntry {
  readonly playerId: string;
  readonly roundPoints: number;
  readonly totalPoints: number;
  readonly remainingCards: number;
}

export interface RoundSummary {
  readonly roundIndex: number;
  readonly contractId: string;
  readonly contractLabel: string;
  readonly winnerId: string;
  readonly entries: readonly RoundScoreEntry[];
}

export interface MatchConfig {
  readonly mode: GameMode;
  readonly scoringMode: ScoringMode;
  /** Lista ordenada de números de ronda a jugar (ej. [1, 2, 9] para Rápida) */
  readonly roundNumbers: readonly number[];
  readonly turnTimeSeconds: number | null;
  readonly jokersPerDeckPair: number;
  readonly turbo?: TurboConfig;
}

export interface VisionPeekState {
  readonly viewerId: string;
  readonly cards: readonly Card[];
}

export type DrawSource = 'DECK' | 'DISCARD' | 'BLIND_STEAL';

export interface GameState {
  readonly config: MatchConfig;
  readonly phase: GamePhase;
  /** Índice actual dentro de config.roundNumbers (0-based) */
  readonly currentRoundIndex: number;
  readonly contract: ContractDefinition;
  readonly players: readonly PlayerState[];
  readonly dealerIndex: number;
  readonly activePlayerIndex: number;
  readonly turnDirection: 1 | -1;
  /** Turnos completados en la ronda actual; primera vuelta termina al llegar a players.length */
  readonly roundTurnsCompleted: number;
  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
  readonly tableMelds: readonly TableMeld[];
  readonly lastDrawnCardId: string | null;
  readonly lastDrawSource: DrawSource | null;
  readonly actionUsedThisTurn: boolean;
  readonly visionPeek: VisionPeekState | null;
  readonly nextMeldSeq: number;
  readonly nextActionCardSeq: number;
  readonly roundHistory: readonly RoundSummary[];
  readonly winnerIds: readonly string[];
}

export type GameCommand =
  | { readonly type: 'MARK_READY'; readonly playerId: string }
  | { readonly type: 'END_REVIEW_PHASE' }
  | { readonly type: 'DRAW_FROM_DECK'; readonly playerId: string }
  | { readonly type: 'DRAW_FROM_DISCARD'; readonly playerId: string }
  | {
      readonly type: 'BLIND_STEAL';
      readonly playerId: string;
      readonly targetPlayerId: string;
    }
  | {
      readonly type: 'PLAY_ACTION_CARD';
      readonly playerId: string;
      readonly actionCardId: string;
      readonly targetPlayerId?: string;
      readonly targetCardIndex?: number;
      readonly discardCardIds?: readonly string[];
    }
  | {
      readonly type: 'MELD_CONTRACT';
      readonly playerId: string;
      readonly groups: readonly (readonly string[])[];
    }
  | {
      readonly type: 'LAY_OFF';
      readonly playerId: string;
      readonly cardId: string;
      readonly meldId: string;
      readonly preferredSide?: LayOffSide;
    }
  | { readonly type: 'DISCARD'; readonly playerId: string; readonly cardId: string }
  | {
      readonly type: 'UPDATE_STAGING_PROGRESS';
      readonly playerId: string;
      readonly filled: number;
      readonly total: number;
    }
  | { readonly type: 'NEXT_ROUND' };

export type DomainEvent =
  | { readonly type: 'ROUND_DEALT'; readonly roundIndex: number; readonly contractId: string }
  | { readonly type: 'REVIEW_PHASE_ENDED'; readonly activePlayerId: string }
  | { readonly type: 'DECK_RESHUFFLED'; readonly newDrawPileCount: number }
  | {
      readonly type: 'CARD_DRAWN';
      readonly playerId: string;
      readonly source: DrawSource;
      readonly cardId: string;
    }
  | {
      readonly type: 'BLIND_STEAL_EXECUTED';
      readonly thiefId: string;
      readonly targetId: string;
      readonly stolenCardId: string;
    }
  | {
      readonly type: 'ACTION_CARD_GRANTED';
      readonly playerId: string;
      readonly actionCard: ActionCard;
    }
  | {
      readonly type: 'ACTION_CARD_PLAYED';
      readonly playerId: string;
      readonly actionType: ActionCardType;
      readonly targetPlayerId?: string;
    }
  | {
      readonly type: 'ACTION_BLOCKED_BY_SHIELD';
      readonly attackerId: string;
      readonly defenderId: string;
      readonly actionType: ActionCardType;
    }
  | { readonly type: 'TURN_SKIPPED'; readonly skippedPlayerId: string }
  | { readonly type: 'PLAYER_MELDED'; readonly playerId: string; readonly meldIds: readonly string[] }
  | {
      readonly type: 'CARD_LAID_OFF';
      readonly playerId: string;
      readonly cardId: string;
      readonly meldId: string;
    }
  | { readonly type: 'CARD_DISCARDED'; readonly playerId: string; readonly cardId: string }
  | { readonly type: 'ONE_CARD_LEFT'; readonly playerId: string }
  | { readonly type: 'TURN_CHANGED'; readonly nextPlayerId: string }
  | { readonly type: 'CHAN_DECLARED'; readonly winnerId: string; readonly roundIndex: number }
  | { readonly type: 'ROUND_FINISHED'; readonly summary: RoundSummary }
  | { readonly type: 'MATCH_FINISHED'; readonly winnerIds: readonly string[] };

export type EngineErrorCode =
  | 'INVALID_PHASE'
  | 'NOT_YOUR_TURN'
  | 'PLAYER_NOT_FOUND'
  | 'FIRST_LAP_MELD_FORBIDDEN'
  | 'ALREADY_MELDED'
  | 'MUST_MELD_FIRST'
  | 'LAY_OFF_SAME_TURN_FORBIDDEN'
  | 'INVALID_MELD'
  | 'CARD_NOT_IN_HAND'
  | 'MELD_NOT_FOUND'
  | 'INVALID_LAY_OFF'
  | 'DECK_EMPTY'
  | 'DISCARD_EMPTY'
  | 'INVALID_CONFIG'
  | 'TURBO_FEATURE_DISABLED'
  | 'BLIND_STEAL_LIMIT_REACHED'
  | 'BLIND_STEAL_CONSECUTIVE_TARGET'
  | 'INVALID_TARGET'
  | 'ACTION_ALREADY_USED_THIS_TURN'
  | 'ACTION_CARD_NOT_FOUND'
  | 'SHIELD_ALREADY_ACTIVE'
  | 'INVALID_ACTION_PARAMS';

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
}

export type ReduceResult =
  | {
      readonly ok: true;
      readonly state: GameState;
      readonly events: readonly DomainEvent[];
    }
  | {
      readonly ok: false;
      readonly state: GameState;
      readonly events: readonly [];
      readonly error: EngineError;
    };

export interface OpponentPublicView {
  readonly id: string;
  readonly name: string;
  readonly isBot: boolean;
  readonly cardCount: number;
  readonly hasMelded: boolean;
  readonly isReadyForRound: boolean;
  readonly totalScore: number;
  readonly roundScores: readonly number[];
  readonly stagingProgress: PlayerStagingProgress;
  readonly isDealer: boolean;
  readonly isActive: boolean;
  readonly actionCardCount: number;
  readonly hasShield: boolean;
  readonly skipNextTurn: boolean;
  readonly canBeBlindStolen: boolean;
}

export interface PlayerGameView {
  readonly viewerId: string;
  readonly config: MatchConfig;
  readonly phase: GamePhase;
  readonly currentRoundIndex: number;
  readonly totalRounds: number;
  readonly contract: ContractDefinition;
  readonly myHand: readonly Card[];
  readonly myHandPoints: number;
  readonly myHasMelded: boolean;
  readonly myActionCards: readonly ActionCard[];
  readonly myHasShield: boolean;
  readonly myBlindStealsRemaining: number;
  readonly myLastBlindStealTargetId: string | null;
  readonly actionUsedThisTurn: boolean;
  readonly visionPeekCards: readonly Card[] | null;
  readonly canMeldNow: boolean;
  readonly canLayOffNow: boolean;
  readonly isFirstLap: boolean;
  readonly roundTurnsCompleted: number;
  readonly isMyTurn: boolean;
  readonly activePlayerId: string;
  readonly dealerPlayerId: string;
  readonly turnDirection: 1 | -1;
  readonly drawPileCount: number;
  readonly discardTop: Card | null;
  readonly discardPrevious: Card | null;
  readonly tableMelds: readonly TableMeld[];
  readonly lastDrawnCardId: string | null;
  readonly lastDrawSource: DrawSource | null;
  readonly players: readonly OpponentPublicView[];
  readonly roundHistory: readonly RoundSummary[];
  readonly winnerIds: readonly string[];
  readonly isLastRound: boolean;
}
