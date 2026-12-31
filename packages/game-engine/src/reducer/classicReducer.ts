import { createDoubleDeck, shuffleCards } from '../deck/deck.js';
import { CLASSIC_CONTRACTS, TURBO_CONTRACTS } from '../model/contracts.js';
import {
  ALL_ACTION_CARD_TYPES,
  type ActionCard,
  type Card,
  type ContractDefinition,
  type DomainEvent,
  type EngineErrorCode,
  type GameCommand,
  type GameState,
  type MatchConfig,
  type PlayerState,
  type ReduceResult,
  type RoundScoreEntry,
  type RoundSummary,
  type SeededRng,
  type TableMeld,
} from '../model/types.js';
import { calculateHandPoints } from '../rules/scoring.js';
import { validateContractMeld, validateLayOff } from '../rules/validators.js';

export const MAX_ACTION_CARDS_IN_HAND = 2;
export const MAX_BLIND_STEALS_PER_ROUND = 3;

export interface PlayerInit {
  readonly id: string;
  readonly name: string;
  readonly isBot: boolean;
}

export function isTurboActionCardsEnabled(config: MatchConfig): boolean {
  return config.mode === 'TURBO' && (config.turbo?.actionCardsEnabled ?? true);
}

export function isTurboBlindStealEnabled(config: MatchConfig): boolean {
  return config.mode === 'TURBO' && (config.turbo?.blindStealEnabled ?? true);
}

export function getContractForRound(
  mode: MatchConfig['mode'],
  roundNumber: number,
): ContractDefinition {
  const list = mode === 'CLASSIC' ? CLASSIC_CONTRACTS : TURBO_CONTRACTS;
  const found = list.find((c) => c.roundNumber === roundNumber);
  if (!found) {
    throw new RangeError(`Contrato inválido para modo ${mode}: ronda ${roundNumber}`);
  }
  return found;
}

function getRequiredStagingTotal(contract: ContractDefinition): number {
  let sum = 0;
  for (const req of contract.requirements) {
    sum += req.exactLength;
  }
  return sum;
}

function err(state: GameState, code: EngineErrorCode, message: string): ReduceResult {
  return { ok: false, state, events: [], error: { code, message } };
}

function createRandomActionCard(
  roundIndex: number,
  seq: number,
  rng: SeededRng,
): ActionCard {
  const type = ALL_ACTION_CARD_TYPES[rng.nextInt(ALL_ACTION_CARD_TYPES.length)]!;
  return {
    id: `act-r${roundIndex}-${seq}`,
    type,
  };
}

/**
 * Extrae `count` cartas del tope del mazo, rebarajando automáticamente el pozo
 * (conservando la carta superior) si el mazo se agota.
 */
function drawCardsWithReshuffle(
  initialDrawPile: readonly Card[],
  initialDiscardPile: readonly Card[],
  count: number,
  rng: SeededRng,
  events: DomainEvent[],
): {
  readonly ok: boolean;
  readonly drawn: readonly Card[];
  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
} {
  let drawPile = [...initialDrawPile];
  let discardPile = [...initialDiscardPile];
  const drawn: Card[] = [];

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length <= 1) {
        return { ok: false, drawn, drawPile, discardPile };
      }
      const topDiscard = discardPile[discardPile.length - 1]!;
      const toReshuffle = discardPile.slice(0, -1);
      drawPile = shuffleCards(toReshuffle, rng);
      discardPile = [topDiscard];
      events.push({ type: 'DECK_RESHUFFLED', newDrawPileCount: drawPile.length });
    }
    drawn.push(drawPile.shift()!);
  }

  return { ok: true, drawn, drawPile, discardPile };
}

function dealRoundState(
  config: MatchConfig,
  basePlayers: readonly PlayerState[],
  currentRoundIndex: number,
  dealerIndex: number,
  roundHistory: readonly RoundSummary[],
  rng: SeededRng,
): { state: GameState; events: DomainEvent[] } {
  const roundNumber = config.roundNumbers[currentRoundIndex]!;
  const contract = getContractForRound(config.mode, roundNumber);
  const jokerCount = contract.allowJokers ? config.jokersPerDeckPair : 0;
  const deck = shuffleCards(createDoubleDeck(jokerCount), rng);

  const cardsPerPlayer =
    config.mode === 'TURBO'
      ? (config.turbo?.initialCards ?? contract.cardsPerPlayer)
      : contract.cardsPerPlayer;

  const grantAction = isTurboActionCardsEnabled(config);
  let actionSeq = 1;
  let cursor = 0;
  const requiredTotal = getRequiredStagingTotal(contract);
  const events: DomainEvent[] = [];

  const players: PlayerState[] = basePlayers.map((p) => {
    const hand = deck.slice(cursor, cursor + cardsPerPlayer);
    cursor += cardsPerPlayer;
    const actionCards: ActionCard[] = [];
    if (grantAction) {
      const card = createRandomActionCard(currentRoundIndex, actionSeq++, rng);
      actionCards.push(card);
    }
    return {
      ...p,
      hand,
      hasMelded: false,
      meldedOnTurnNumber: null,
      isReadyForRound: p.isBot,
      stagingProgress: { filled: 0, total: requiredTotal },
      actionCards,
      hasShield: false,
      skipNextTurn: false,
      blindStealsUsedThisRound: 0,
      lastBlindStealTargetId: null,
    };
  });

  const firstDiscard = deck[cursor]!;
  cursor += 1;
  const drawPile = deck.slice(cursor);
  const activePlayerIndex = (dealerIndex + 1) % players.length;

  events.push({
    type: 'ROUND_DEALT',
    roundIndex: currentRoundIndex,
    contractId: contract.id,
  });

  const state: GameState = {
    config,
    phase: 'REVIEW_PHASE',
    currentRoundIndex,
    contract,
    players,
    dealerIndex,
    activePlayerIndex,
    turnDirection: 1,
    roundTurnsCompleted: 0,
    drawPile,
    discardPile: [firstDiscard],
    tableMelds: [],
    lastDrawnCardId: null,
    lastDrawSource: null,
    actionUsedThisTurn: false,
    visionPeek: null,
    nextMeldSeq: 1,
    nextActionCardSeq: actionSeq,
    roundHistory,
    winnerIds: [],
  };

  return { state, events };
}

export function createMatch(
  config: MatchConfig,
  playerInits: readonly PlayerInit[],
  rng: SeededRng,
): { readonly state: GameState; readonly events: readonly DomainEvent[] } {
  if (playerInits.length < 2 || playerInits.length > 6) {
    throw new RangeError(
      `Carioca requiere entre 2 y 6 jugadores; se recibieron ${playerInits.length}.`,
    );
  }
  if (config.roundNumbers.length === 0) {
    throw new RangeError('Debe seleccionarse al menos una ronda.');
  }

  const initialPlayers: PlayerState[] = playerInits.map((p) => ({
    id: p.id,
    name: p.name,
    isBot: p.isBot,
    hand: [],
    hasMelded: false,
    meldedOnTurnNumber: null,
    isReadyForRound: p.isBot,
    totalScore: 0,
    roundScores: [],
    stagingProgress: { filled: 0, total: 0 },
    actionCards: [],
    hasShield: false,
    skipNextTurn: false,
    blindStealsUsedThisRound: 0,
    lastBlindStealTargetId: null,
  }));

  return dealRoundState(config, initialPlayers, 0, 0, [], rng);
}

function finishRound(
  state: GameState,
  winnerId: string,
  events: DomainEvent[],
): ReduceResult {
  const entries: RoundScoreEntry[] = [];
  const updatedPlayers: PlayerState[] = state.players.map((p) => {
    const roundPoints =
      p.id === winnerId ? 0 : calculateHandPoints(p.hand, state.config.scoringMode);
    const totalPoints = p.totalScore + roundPoints;
    entries.push({
      playerId: p.id,
      roundPoints,
      totalPoints,
      remainingCards: p.hand.length,
    });
    return {
      ...p,
      totalScore: totalPoints,
      roundScores: [...p.roundScores, roundPoints],
    };
  });

  const summary: RoundSummary = {
    roundIndex: state.currentRoundIndex,
    contractId: state.contract.id,
    contractLabel: state.contract.label,
    winnerId,
    entries,
  };

  events.push({
    type: 'CHAN_DECLARED',
    winnerId,
    roundIndex: state.currentRoundIndex,
  });
  events.push({
    type: 'ROUND_FINISHED',
    summary,
  });

  const nextState: GameState = {
    ...state,
    phase: 'ROUND_SCORING',
    players: updatedPlayers,
    lastDrawnCardId: null,
    lastDrawSource: null,
    actionUsedThisTurn: false,
    visionPeek: null,
    roundHistory: [...state.roundHistory, summary],
  };

  return { ok: true, state: nextState, events };
}

function getNextPlayerIndex(
  currentIndex: number,
  direction: 1 | -1,
  playerCount: number,
): number {
  return (currentIndex + direction + playerCount) % playerCount;
}

function ensureActivePlayer(state: GameState, playerId: string): ReduceResult | null {
  const active = state.players[state.activePlayerIndex];
  if (!active || active.id !== playerId) {
    return err(state, 'NOT_YOUR_TURN', 'No es tu turno.');
  }
  return null;
}

export function reduceGameState(
  state: GameState,
  command: GameCommand,
  rng: SeededRng,
): ReduceResult {
  switch (command.type) {
    case 'UPDATE_STAGING_PROGRESS': {
      if (
        state.phase !== 'REVIEW_PHASE' &&
        state.phase !== 'TURN_WAIT_DRAW' &&
        state.phase !== 'TURN_PLAYING'
      ) {
        return err(state, 'INVALID_PHASE', 'No se pueden organizar sub-manos en esta fase.');
      }
      const idx = state.players.findIndex((p) => p.id === command.playerId);
      if (idx === -1) {
        return err(state, 'PLAYER_NOT_FOUND', 'Jugador no encontrado.');
      }
      const player = state.players[idx]!;
      if (player.hasMelded) {
        return err(state, 'ALREADY_MELDED', 'Ya te bajaste en esta ronda.');
      }
      const total = Math.max(0, command.total);
      const filled = Math.max(0, Math.min(command.filled, total));
      const nextPlayers = state.players.map((p, i) =>
        i === idx ? { ...p, stagingProgress: { filled, total } } : p,
      );
      return {
        ok: true,
        state: { ...state, players: nextPlayers },
        events: [],
      };
    }

    case 'MARK_READY': {
      if (state.phase !== 'REVIEW_PHASE') {
        return err(state, 'INVALID_PHASE', 'La fase de revisión ya terminó.');
      }
      const idx = state.players.findIndex((p) => p.id === command.playerId);
      if (idx === -1) {
        return err(state, 'PLAYER_NOT_FOUND', 'Jugador no encontrado.');
      }
      const nextPlayers = state.players.map((p, i) =>
        i === idx ? { ...p, isReadyForRound: true } : p,
      );
      const allReady = nextPlayers.every((p) => p.isReadyForRound);
      if (!allReady) {
        return {
          ok: true,
          state: { ...state, players: nextPlayers },
          events: [],
        };
      }
      const activePlayer = nextPlayers[state.activePlayerIndex]!;
      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_WAIT_DRAW',
          players: nextPlayers,
        },
        events: [{ type: 'REVIEW_PHASE_ENDED', activePlayerId: activePlayer.id }],
      };
    }

    case 'END_REVIEW_PHASE': {
      if (state.phase !== 'REVIEW_PHASE') {
        return err(state, 'INVALID_PHASE', 'La fase de revisión ya terminó.');
      }
      const nextPlayers = state.players.map((p) => ({ ...p, isReadyForRound: true }));
      const activePlayer = nextPlayers[state.activePlayerIndex]!;
      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_WAIT_DRAW',
          players: nextPlayers,
        },
        events: [{ type: 'REVIEW_PHASE_ENDED', activePlayerId: activePlayer.id }],
      };
    }

    case 'DRAW_FROM_DECK': {
      if (state.phase !== 'TURN_WAIT_DRAW') {
        return err(state, 'INVALID_PHASE', 'Debes robar al inicio de tu turno.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      const events: DomainEvent[] = [];
      const drawRes = drawCardsWithReshuffle(state.drawPile, state.discardPile, 1, rng, events);
      if (!drawRes.ok) {
        return err(state, 'DECK_EMPTY', 'No quedan cartas en el mazo ni en el pozo para rebarajar.');
      }

      const drawnCard = drawRes.drawn[0]!;
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex
          ? { ...p, hand: [...p.hand, drawnCard], lastBlindStealTargetId: null }
          : p,
      );

      events.push({
        type: 'CARD_DRAWN',
        playerId: command.playerId,
        source: 'DECK',
        cardId: drawnCard.id,
      });

      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_PLAYING',
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
          players: nextPlayers,
          lastDrawnCardId: drawnCard.id,
          lastDrawSource: 'DECK',
          visionPeek: null,
        },
        events,
      };
    }

    case 'DRAW_FROM_DISCARD': {
      if (state.phase !== 'TURN_WAIT_DRAW') {
        return err(state, 'INVALID_PHASE', 'Debes robar al inicio de tu turno.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      if (state.discardPile.length === 0) {
        return err(state, 'DISCARD_EMPTY', 'El pozo está vacío.');
      }

      const drawnCard = state.discardPile[state.discardPile.length - 1]!;
      const nextDiscardPile = state.discardPile.slice(0, -1);
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex
          ? { ...p, hand: [...p.hand, drawnCard], lastBlindStealTargetId: null }
          : p,
      );

      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_PLAYING',
          discardPile: nextDiscardPile,
          players: nextPlayers,
          lastDrawnCardId: drawnCard.id,
          lastDrawSource: 'DISCARD',
        },
        events: [
          {
            type: 'CARD_DRAWN',
            playerId: command.playerId,
            source: 'DISCARD',
            cardId: drawnCard.id,
          },
        ],
      };
    }

    case 'BLIND_STEAL': {
      if (!isTurboBlindStealEnabled(state.config)) {
        return err(state, 'TURBO_FEATURE_DISABLED', 'El robo ciego solo está activo en Modo Turbo.');
      }
      if (state.phase !== 'TURN_WAIT_DRAW') {
        return err(state, 'INVALID_PHASE', 'El robo ciego se hace al inicio de tu turno.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      const thief = state.players[state.activePlayerIndex]!;
      if (thief.blindStealsUsedThisRound >= MAX_BLIND_STEALS_PER_ROUND) {
        return err(
          state,
          'BLIND_STEAL_LIMIT_REACHED',
          `Ya usaste tus ${MAX_BLIND_STEALS_PER_ROUND} robos ciegos de esta ronda.`,
        );
      }
      if (command.targetPlayerId === thief.id) {
        return err(state, 'INVALID_TARGET', 'No puedes robarte a ti mismo.');
      }
      if (thief.lastBlindStealTargetId === command.targetPlayerId) {
        return err(
          state,
          'BLIND_STEAL_CONSECUTIVE_TARGET',
          'No puedes robarle al mismo jugador dos turnos seguidos.',
        );
      }

      const targetIdx = state.players.findIndex((p) => p.id === command.targetPlayerId);
      if (targetIdx === -1) {
        return err(state, 'PLAYER_NOT_FOUND', 'Rival no encontrado.');
      }
      const target = state.players[targetIdx]!;
      if (target.hand.length === 0) {
        return err(state, 'INVALID_TARGET', 'Ese jugador no tiene cartas en la mano.');
      }

      const events: DomainEvent[] = [];
      const replacementRes = drawCardsWithReshuffle(
        state.drawPile,
        state.discardPile,
        1,
        rng,
        events,
      );
      if (!replacementRes.ok) {
        return err(state, 'DECK_EMPTY', 'No quedan cartas en el mazo para reponer al rival.');
      }

      const stolenIdx = rng.nextInt(target.hand.length);
      const stolenCard = target.hand[stolenIdx]!;
      const replacementCard = replacementRes.drawn[0]!;

      const nextPlayers = state.players.map((p, i) => {
        if (i === state.activePlayerIndex) {
          return {
            ...p,
            hand: [...p.hand, stolenCard],
            blindStealsUsedThisRound: p.blindStealsUsedThisRound + 1,
            lastBlindStealTargetId: target.id,
          };
        }
        if (i === targetIdx) {
          const nextTargetHand = p.hand.filter((_, idx) => idx !== stolenIdx);
          nextTargetHand.push(replacementCard);
          return { ...p, hand: nextTargetHand };
        }
        return p;
      });

      events.push({
        type: 'BLIND_STEAL_EXECUTED',
        thiefId: thief.id,
        targetId: target.id,
        stolenCardId: stolenCard.id,
      });
      events.push({
        type: 'CARD_DRAWN',
        playerId: thief.id,
        source: 'BLIND_STEAL',
        cardId: stolenCard.id,
      });

      return {
        ok: true,
        state: {
          ...state,
          phase: 'TURN_PLAYING',
          drawPile: replacementRes.drawPile,
          discardPile: replacementRes.discardPile,
          players: nextPlayers,
          lastDrawnCardId: stolenCard.id,
          lastDrawSource: 'BLIND_STEAL',
          visionPeek: null,
        },
        events,
      };
    }

    case 'PLAY_ACTION_CARD': {
      if (!isTurboActionCardsEnabled(state.config)) {
        return err(state, 'TURBO_FEATURE_DISABLED', 'Las cartas de acción solo están activas en Modo Turbo.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      if (state.actionUsedThisTurn) {
        return err(
          state,
          'ACTION_ALREADY_USED_THIS_TURN',
          'Solo puedes jugar 1 carta de acción por turno.',
        );
      }

      const actor = state.players[state.activePlayerIndex]!;
      const actionCard = actor.actionCards.find((a) => a.id === command.actionCardId);
      if (!actionCard) {
        return err(state, 'ACTION_CARD_NOT_FOUND', 'No tienes esa carta de acción en mano.');
      }

      // Visión se puede jugar antes o después de robar; las demás solo tras robar
      if (actionCard.type === 'VISION') {
        if (state.phase !== 'TURN_WAIT_DRAW' && state.phase !== 'TURN_PLAYING') {
          return err(state, 'INVALID_PHASE', 'No puedes usar Visión en esta fase.');
        }
      } else if (state.phase !== 'TURN_PLAYING') {
        return err(
          state,
          'INVALID_PHASE',
          'Primero debes robar antes de jugar esta carta de acción.',
        );
      }

      const removeActionFromActor = (players: readonly PlayerState[]): PlayerState[] =>
        players.map((p, i) =>
          i === state.activePlayerIndex
            ? { ...p, actionCards: p.actionCards.filter((a) => a.id !== actionCard.id) }
            : p,
        );

      const events: DomainEvent[] = [];

      switch (actionCard.type) {
        case 'ESCUDO': {
          if (actor.hasShield) {
            return err(state, 'SHIELD_ALREADY_ACTIVE', 'Ya tienes un Escudo activo.');
          }
          const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
            i === state.activePlayerIndex ? { ...p, hasShield: true } : p,
          );
          events.push({ type: 'ACTION_CARD_PLAYED', playerId: actor.id, actionType: 'ESCUDO' });
          return {
            ok: true,
            state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
            events,
          };
        }

        case 'REVERSA': {
          const nextDirection: 1 | -1 = state.turnDirection === 1 ? -1 : 1;
          const nextPlayers = removeActionFromActor(state.players);
          events.push({ type: 'ACTION_CARD_PLAYED', playerId: actor.id, actionType: 'REVERSA' });
          return {
            ok: true,
            state: {
              ...state,
              players: nextPlayers,
              turnDirection: nextDirection,
              actionUsedThisTurn: true,
            },
            events,
          };
        }

        case 'VISION': {
          let drawPile = state.drawPile;
          let discardPile = state.discardPile;
          if (drawPile.length === 0 && discardPile.length > 1) {
            const top = discardPile[discardPile.length - 1]!;
            drawPile = shuffleCards(discardPile.slice(0, -1), rng);
            discardPile = [top];
            events.push({ type: 'DECK_RESHUFFLED', newDrawPileCount: drawPile.length });
          }
          const peekCards = drawPile.slice(0, 3);
          const nextPlayers = removeActionFromActor(state.players);
          events.push({ type: 'ACTION_CARD_PLAYED', playerId: actor.id, actionType: 'VISION' });
          return {
            ok: true,
            state: {
              ...state,
              drawPile,
              discardPile,
              players: nextPlayers,
              actionUsedThisTurn: true,
              visionPeek: { viewerId: actor.id, cards: peekCards },
            },
            events,
          };
        }

        case 'REMEZON': {
          const combined = [...state.drawPile, ...state.discardPile];
          const nextDrawPile = shuffleCards(combined, rng);
          const nextPlayers = removeActionFromActor(state.players);
          events.push({ type: 'ACTION_CARD_PLAYED', playerId: actor.id, actionType: 'REMEZON' });
          events.push({ type: 'DECK_RESHUFFLED', newDrawPileCount: nextDrawPile.length });
          return {
            ok: true,
            state: {
              ...state,
              drawPile: nextDrawPile,
              discardPile: [],
              players: nextPlayers,
              actionUsedThisTurn: true,
              visionPeek: null,
            },
            events,
          };
        }

        case 'CAMBIAZO': {
          const ids = command.discardCardIds ?? [];
          const requiredCount = Math.min(3, actor.hand.length);
          if (ids.length !== requiredCount || requiredCount === 0) {
            return err(
              state,
              'INVALID_ACTION_PARAMS',
              `Debes elegir exactamente ${requiredCount} carta(s) para Cambiazo.`,
            );
          }
          const uniqueIds = new Set(ids);
          if (uniqueIds.size !== ids.length) {
            return err(state, 'INVALID_ACTION_PARAMS', 'No puedes elegir la misma carta dos veces.');
          }
          const cardsToDump: Card[] = [];
          for (const cid of ids) {
            const found = actor.hand.find((c) => c.id === cid);
            if (!found) {
              return err(state, 'CARD_NOT_IN_HAND', `La carta ${cid} no está en tu mano.`);
            }
            cardsToDump.push(found);
          }

          const discardAfterDump = [...state.discardPile, ...cardsToDump];
          const drawRes = drawCardsWithReshuffle(
            state.drawPile,
            discardAfterDump,
            requiredCount,
            rng,
            events,
          );
          if (!drawRes.ok) {
            return err(state, 'DECK_EMPTY', 'No hay suficientes cartas en el mazo para Cambiazo.');
          }

          const nextPlayers = removeActionFromActor(state.players).map((p, i) => {
            if (i !== state.activePlayerIndex) return p;
            const kept = p.hand.filter((c) => !uniqueIds.has(c.id));
            return { ...p, hand: [...kept, ...drawRes.drawn] };
          });

          events.push({ type: 'ACTION_CARD_PLAYED', playerId: actor.id, actionType: 'CAMBIAZO' });
          return {
            ok: true,
            state: {
              ...state,
              drawPile: drawRes.drawPile,
              discardPile: drawRes.discardPile,
              players: nextPlayers,
              actionUsedThisTurn: true,
              visionPeek: null,
            },
            events,
          };
        }

        case 'DESCARGA': {
          const targetIdx = getNextPlayerIndex(
            state.activePlayerIndex,
            state.turnDirection,
            state.players.length,
          );
          const target = state.players[targetIdx]!;

          if (target.hasShield) {
            const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
              i === targetIdx ? { ...p, hasShield: false } : p,
            );
            events.push({
              type: 'ACTION_BLOCKED_BY_SHIELD',
              attackerId: actor.id,
              defenderId: target.id,
              actionType: 'DESCARGA',
            });
            return {
              ok: true,
              state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
              events,
            };
          }

          const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
            i === targetIdx ? { ...p, skipNextTurn: true } : p,
          );
          events.push({
            type: 'ACTION_CARD_PLAYED',
            playerId: actor.id,
            actionType: 'DESCARGA',
            targetPlayerId: target.id,
          });
          return {
            ok: true,
            state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
            events,
          };
        }

        case 'ATRACO': {
          if (!command.targetPlayerId || command.targetPlayerId === actor.id) {
            return err(state, 'INVALID_TARGET', 'Elige un rival válido para Atraco.');
          }
          const targetIdx = state.players.findIndex((p) => p.id === command.targetPlayerId);
          if (targetIdx === -1) {
            return err(state, 'PLAYER_NOT_FOUND', 'Rival no encontrado.');
          }
          const target = state.players[targetIdx]!;
          if (target.hand.length === 0) {
            return err(state, 'INVALID_TARGET', 'Ese jugador no tiene cartas.');
          }

          if (target.hasShield) {
            const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
              i === targetIdx ? { ...p, hasShield: false } : p,
            );
            events.push({
              type: 'ACTION_BLOCKED_BY_SHIELD',
              attackerId: actor.id,
              defenderId: target.id,
              actionType: 'ATRACO',
            });
            return {
              ok: true,
              state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
              events,
            };
          }

          const pickIdx =
            command.targetCardIndex !== undefined
              ? command.targetCardIndex
              : rng.nextInt(target.hand.length);
          if (pickIdx < 0 || pickIdx >= target.hand.length) {
            return err(state, 'INVALID_ACTION_PARAMS', 'Índice de carta inválido para Atraco.');
          }

          const replacementRes = drawCardsWithReshuffle(
            state.drawPile,
            state.discardPile,
            1,
            rng,
            events,
          );
          if (!replacementRes.ok) {
            return err(state, 'DECK_EMPTY', 'No quedan cartas para reponer al rival.');
          }

          const stolenCard = target.hand[pickIdx]!;
          const replacementCard = replacementRes.drawn[0]!;
          const nextPlayers = removeActionFromActor(state.players).map((p, i) => {
            if (i === state.activePlayerIndex) {
              return { ...p, hand: [...p.hand, stolenCard] };
            }
            if (i === targetIdx) {
              const nextHand = p.hand.filter((_, idx) => idx !== pickIdx);
              nextHand.push(replacementCard);
              return { ...p, hand: nextHand };
            }
            return p;
          });

          events.push({
            type: 'ACTION_CARD_PLAYED',
            playerId: actor.id,
            actionType: 'ATRACO',
            targetPlayerId: target.id,
          });
          return {
            ok: true,
            state: {
              ...state,
              drawPile: replacementRes.drawPile,
              discardPile: replacementRes.discardPile,
              players: nextPlayers,
              lastDrawnCardId: stolenCard.id,
              actionUsedThisTurn: true,
              visionPeek: null,
            },
            events,
          };
        }

        case 'INTERCAMBIO': {
          if (!command.targetPlayerId || command.targetPlayerId === actor.id) {
            return err(state, 'INVALID_TARGET', 'Elige un rival válido para Intercambio.');
          }
          const targetIdx = state.players.findIndex((p) => p.id === command.targetPlayerId);
          if (targetIdx === -1) {
            return err(state, 'PLAYER_NOT_FOUND', 'Rival no encontrado.');
          }
          const target = state.players[targetIdx]!;
          if (target.hand.length === 0 || actor.hand.length === 0) {
            return err(state, 'INVALID_TARGET', 'Ambos jugadores deben tener cartas para intercambiar.');
          }

          if (target.hasShield) {
            const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
              i === targetIdx ? { ...p, hasShield: false } : p,
            );
            events.push({
              type: 'ACTION_BLOCKED_BY_SHIELD',
              attackerId: actor.id,
              defenderId: target.id,
              actionType: 'INTERCAMBIO',
            });
            return {
              ok: true,
              state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
              events,
            };
          }

          const actorIdx = rng.nextInt(actor.hand.length);
          const targetCardIdx = rng.nextInt(target.hand.length);
          const actorCard = actor.hand[actorIdx]!;
          const targetCard = target.hand[targetCardIdx]!;

          const nextPlayers = removeActionFromActor(state.players).map((p, i) => {
            if (i === state.activePlayerIndex) {
              const nextHand = p.hand.filter((_, idx) => idx !== actorIdx);
              nextHand.push(targetCard);
              return { ...p, hand: nextHand };
            }
            if (i === targetIdx) {
              const nextHand = p.hand.filter((_, idx) => idx !== targetCardIdx);
              nextHand.push(actorCard);
              return { ...p, hand: nextHand };
            }
            return p;
          });

          events.push({
            type: 'ACTION_CARD_PLAYED',
            playerId: actor.id,
            actionType: 'INTERCAMBIO',
            targetPlayerId: target.id,
          });
          return {
            ok: true,
            state: {
              ...state,
              players: nextPlayers,
              lastDrawnCardId: targetCard.id,
              actionUsedThisTurn: true,
            },
            events,
          };
        }

        case 'BOMBA': {
          if (!command.targetPlayerId || command.targetPlayerId === actor.id) {
            return err(state, 'INVALID_TARGET', 'Elige un rival válido para Bomba.');
          }
          const targetIdx = state.players.findIndex((p) => p.id === command.targetPlayerId);
          if (targetIdx === -1) {
            return err(state, 'PLAYER_NOT_FOUND', 'Rival no encontrado.');
          }
          const target = state.players[targetIdx]!;
          if (target.hand.length === 0) {
            return err(state, 'INVALID_TARGET', 'Ese jugador no tiene cartas.');
          }

          if (target.hasShield) {
            const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
              i === targetIdx ? { ...p, hasShield: false } : p,
            );
            events.push({
              type: 'ACTION_BLOCKED_BY_SHIELD',
              attackerId: actor.id,
              defenderId: target.id,
              actionType: 'BOMBA',
            });
            return {
              ok: true,
              state: { ...state, players: nextPlayers, actionUsedThisTurn: true },
              events,
            };
          }

          const count = Math.min(3, target.hand.length);
          const remaining = [...target.hand];
          const dumped: Card[] = [];
          for (let i = 0; i < count; i++) {
            const pick = rng.nextInt(remaining.length);
            dumped.push(remaining.splice(pick, 1)[0]!);
          }

          const discardAfterBomb = [...state.discardPile, ...dumped];
          const drawRes = drawCardsWithReshuffle(
            state.drawPile,
            discardAfterBomb,
            count,
            rng,
            events,
          );
          if (!drawRes.ok) {
            return err(state, 'DECK_EMPTY', 'No hay suficientes cartas para resolver Bomba.');
          }

          const nextPlayers = removeActionFromActor(state.players).map((p, i) =>
            i === targetIdx ? { ...p, hand: [...remaining, ...drawRes.drawn] } : p,
          );

          events.push({
            type: 'ACTION_CARD_PLAYED',
            playerId: actor.id,
            actionType: 'BOMBA',
            targetPlayerId: target.id,
          });
          return {
            ok: true,
            state: {
              ...state,
              drawPile: drawRes.drawPile,
              discardPile: drawRes.discardPile,
              players: nextPlayers,
              actionUsedThisTurn: true,
              visionPeek: null,
            },
            events,
          };
        }
      }
      return err(state, 'ACTION_CARD_NOT_FOUND', 'Carta de acción desconocida.');
    }

    case 'MELD_CONTRACT': {
      if (state.phase !== 'TURN_PLAYING') {
        return err(state, 'INVALID_PHASE', 'Solo puedes bajarte después de robar en tu turno.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      const player = state.players[state.activePlayerIndex]!;
      if (player.hasMelded) {
        return err(state, 'ALREADY_MELDED', 'Ya te bajaste en esta ronda.');
      }
      if (state.roundTurnsCompleted < state.players.length) {
        return err(state, 'FIRST_LAP_MELD_FORBIDDEN', 'Primera vuelta: nadie se baja todavía.');
      }

      const handById = new Map<string, Card>();
      for (const card of player.hand) {
        handById.set(card.id, card);
      }

      const resolvedGroups: Card[][] = [];
      const usedIds = new Set<string>();
      for (const groupIds of command.groups) {
        const groupCards: Card[] = [];
        for (const cardId of groupIds) {
          const card = handById.get(cardId);
          if (!card) {
            return err(state, 'CARD_NOT_IN_HAND', `La carta ${cardId} no está en tu mano.`);
          }
          groupCards.push(card);
          usedIds.add(cardId);
        }
        resolvedGroups.push(groupCards);
      }

      const validation = validateContractMeld(state.contract, resolvedGroups);
      if (!validation.valid) {
        return err(state, 'INVALID_MELD', validation.reason);
      }

      let meldSeq = state.nextMeldSeq;
      const createdMelds: TableMeld[] = validation.validatedGroups.map((group) => {
        const meldId = `meld-r${state.currentRoundIndex}-${meldSeq++}`;
        return {
          id: meldId,
          ownerId: player.id,
          kind: group.kind,
          suit: group.kind === 'TRIO' ? null : group.suit,
          trioRank: group.kind === 'TRIO' ? group.rank : null,
          cards: group.orderedCards,
          resolvedRanks: group.resolvedRanks,
        };
      });

      const events: DomainEvent[] = [
        {
          type: 'PLAYER_MELDED',
          playerId: player.id,
          meldIds: createdMelds.map((m) => m.id),
        },
      ];

      let nextActionSeq = state.nextActionCardSeq;
      let nextActionCards = player.actionCards;
      if (
        isTurboActionCardsEnabled(state.config) &&
        player.actionCards.length < MAX_ACTION_CARDS_IN_HAND
      ) {
        const bonus = createRandomActionCard(state.currentRoundIndex, nextActionSeq++, rng);
        nextActionCards = [...player.actionCards, bonus];
        events.push({ type: 'ACTION_CARD_GRANTED', playerId: player.id, actionCard: bonus });
      }

      const nextHand = player.hand.filter((c) => !usedIds.has(c.id));
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex
          ? {
              ...p,
              hand: nextHand,
              hasMelded: true,
              meldedOnTurnNumber: state.roundTurnsCompleted,
              stagingProgress: { filled: 0, total: 0 },
              actionCards: nextActionCards,
            }
          : p,
      );

      const intermediateState: GameState = {
        ...state,
        players: nextPlayers,
        tableMelds: [...state.tableMelds, ...createdMelds],
        nextMeldSeq: meldSeq,
        nextActionCardSeq: nextActionSeq,
      };

      if (nextHand.length === 0) {
        return finishRound(intermediateState, player.id, events);
      }

      if (nextHand.length === 1) {
        events.push({ type: 'ONE_CARD_LEFT', playerId: player.id });
      }

      return { ok: true, state: intermediateState, events };
    }

    case 'LAY_OFF': {
      if (state.phase !== 'TURN_PLAYING') {
        return err(
          state,
          'INVALID_PHASE',
          'Solo puedes agregar cartas después de robar en tu turno.',
        );
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      const player = state.players[state.activePlayerIndex]!;
      if (!player.hasMelded) {
        return err(state, 'MUST_MELD_FIRST', 'Primero debes bajarte para agregar cartas a la mesa.');
      }
      if (
        player.meldedOnTurnNumber === null ||
        state.roundTurnsCompleted <= player.meldedOnTurnNumber
      ) {
        return err(
          state,
          'LAY_OFF_SAME_TURN_FORBIDDEN',
          'Las cartas sobrantes se agregan desde tu próximo turno.',
        );
      }

      const card = player.hand.find((c) => c.id === command.cardId);
      if (!card) {
        return err(state, 'CARD_NOT_IN_HAND', 'La carta indicada no está en tu mano.');
      }

      const meldIdx = state.tableMelds.findIndex((m) => m.id === command.meldId);
      if (meldIdx === -1) {
        return err(state, 'MELD_NOT_FOUND', 'El juego seleccionado no existe en la mesa.');
      }
      const targetMeld = state.tableMelds[meldIdx]!;

      const layOffResult = validateLayOff(targetMeld, card, {
        allowJokers: state.contract.allowJokers,
        preferredSide: command.preferredSide ?? 'AUTO',
      });
      if (!layOffResult.valid) {
        return err(state, 'INVALID_LAY_OFF', layOffResult.reason);
      }

      const nextHand = player.hand.filter((c) => c.id !== card.id);
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex ? { ...p, hand: nextHand } : p,
      );
      const nextMelds = state.tableMelds.map((m, i) =>
        i === meldIdx
          ? {
              ...m,
              cards: layOffResult.updatedCards,
              resolvedRanks: layOffResult.updatedResolvedRanks,
            }
          : m,
      );

      const events: DomainEvent[] = [
        {
          type: 'CARD_LAID_OFF',
          playerId: player.id,
          cardId: card.id,
          meldId: targetMeld.id,
        },
      ];

      const intermediateState: GameState = {
        ...state,
        players: nextPlayers,
        tableMelds: nextMelds,
      };

      if (nextHand.length === 0) {
        return finishRound(intermediateState, player.id, events);
      }

      if (nextHand.length === 1) {
        events.push({ type: 'ONE_CARD_LEFT', playerId: player.id });
      }

      return { ok: true, state: intermediateState, events };
    }

    case 'DISCARD': {
      if (state.phase !== 'TURN_PLAYING') {
        return err(state, 'INVALID_PHASE', 'Debes robar antes de botar una carta.');
      }
      const turnErr = ensureActivePlayer(state, command.playerId);
      if (turnErr) return turnErr;

      const player = state.players[state.activePlayerIndex]!;
      const card = player.hand.find((c) => c.id === command.cardId);
      if (!card) {
        return err(state, 'CARD_NOT_IN_HAND', 'La carta a botar no está en tu mano.');
      }

      const nextHand = player.hand.filter((c) => c.id !== card.id);
      let nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex ? { ...p, hand: nextHand } : p,
      );
      const nextDiscardPile = [...state.discardPile, card];

      const events: DomainEvent[] = [
        {
          type: 'CARD_DISCARDED',
          playerId: player.id,
          cardId: card.id,
        },
      ];

      const intermediateState: GameState = {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscardPile,
        lastDrawnCardId: null,
        lastDrawSource: null,
        actionUsedThisTurn: false,
        visionPeek: null,
      };

      if (nextHand.length === 0) {
        return finishRound(intermediateState, player.id, events);
      }

      if (nextHand.length === 1) {
        events.push({ type: 'ONE_CARD_LEFT', playerId: player.id });
      }

      // Avanzar al siguiente jugador, saltando a quienes tengan Descarga activa (skipNextTurn)
      let nextPlayerIndex = getNextPlayerIndex(
        state.activePlayerIndex,
        state.turnDirection,
        nextPlayers.length,
      );
      let turnsCompleted = state.roundTurnsCompleted + 1;

      for (let guard = 0; guard < nextPlayers.length; guard++) {
        const candidate = nextPlayers[nextPlayerIndex]!;
        if (!candidate.skipNextTurn) break;
        nextPlayers = nextPlayers.map((p, idx) =>
          idx === nextPlayerIndex ? { ...p, skipNextTurn: false } : p,
        );
        events.push({ type: 'TURN_SKIPPED', skippedPlayerId: candidate.id });
        turnsCompleted++;
        nextPlayerIndex = getNextPlayerIndex(
          nextPlayerIndex,
          state.turnDirection,
          nextPlayers.length,
        );
      }

      const nextPlayer = nextPlayers[nextPlayerIndex]!;
      events.push({ type: 'TURN_CHANGED', nextPlayerId: nextPlayer.id });

      return {
        ok: true,
        state: {
          ...intermediateState,
          players: nextPlayers,
          phase: 'TURN_WAIT_DRAW',
          activePlayerIndex: nextPlayerIndex,
          roundTurnsCompleted: turnsCompleted,
        },
        events,
      };
    }

    case 'NEXT_ROUND': {
      if (state.phase !== 'ROUND_SCORING') {
        return err(state, 'INVALID_PHASE', 'Solo se puede avanzar de ronda desde puntajes.');
      }

      const nextRoundIndex = state.currentRoundIndex + 1;
      if (nextRoundIndex >= state.config.roundNumbers.length) {
        let minScore = Number.POSITIVE_INFINITY;
        for (const p of state.players) {
          if (p.totalScore < minScore) minScore = p.totalScore;
        }
        const winnerIds = state.players
          .filter((p) => p.totalScore === minScore)
          .map((p) => p.id);

        return {
          ok: true,
          state: {
            ...state,
            phase: 'MATCH_FINISHED',
            winnerIds,
          },
          events: [{ type: 'MATCH_FINISHED', winnerIds }],
        };
      }

      const nextDealerIndex = (state.dealerIndex + 1) % state.players.length;
      const dealt = dealRoundState(
        state.config,
        state.players,
        nextRoundIndex,
        nextDealerIndex,
        state.roundHistory,
        rng,
      );

      return {
        ok: true,
        state: dealt.state,
        events: dealt.events,
      };
    }
  }
}
