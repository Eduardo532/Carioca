import { createDoubleDeck, shuffleCards } from '../deck/deck.js';
import { CLASSIC_CONTRACTS, TURBO_CONTRACTS } from '../model/contracts.js';
import type {
  Card,
  ContractDefinition,
  DomainEvent,
  EngineErrorCode,
  GameCommand,
  GameState,
  MatchConfig,
  PlayerState,
  ReduceResult,
  RoundScoreEntry,
  RoundSummary,
  SeededRng,
  TableMeld,
} from '../model/types.js';
import { calculateHandPoints } from '../rules/scoring.js';
import { validateContractMeld, validateLayOff } from '../rules/validators.js';

export interface PlayerInit {
  readonly id: string;
  readonly name: string;
  readonly isBot: boolean;
}

export function getContractForRound(mode: MatchConfig['mode'], roundNumber: number): ContractDefinition {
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

  let cursor = 0;
  const requiredTotal = getRequiredStagingTotal(contract);
  const players: PlayerState[] = basePlayers.map((p) => {
    const hand = deck.slice(cursor, cursor + contract.cardsPerPlayer);
    cursor += contract.cardsPerPlayer;
    return {
      ...p,
      hand,
      hasMelded: false,
      meldedOnTurnNumber: null,
      isReadyForRound: p.isBot,
      stagingProgress: { filled: 0, total: requiredTotal },
    };
  });

  const firstDiscard = deck[cursor]!;
  cursor += 1;
  const drawPile = deck.slice(cursor);
  const activePlayerIndex = (dealerIndex + 1) % players.length;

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
    nextMeldSeq: 1,
    roundHistory,
    winnerIds: [],
  };

  return {
    state,
    events: [
      {
        type: 'ROUND_DEALT',
        roundIndex: currentRoundIndex,
        contractId: contract.id,
      },
    ],
  };
}

export function createMatch(
  config: MatchConfig,
  playerInits: readonly PlayerInit[],
  rng: SeededRng,
): { readonly state: GameState; readonly events: readonly DomainEvent[] } {
  if (playerInits.length < 2 || playerInits.length > 6) {
    throw new RangeError(`Carioca requiere entre 2 y 6 jugadores; se recibieron ${playerInits.length}.`);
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

      let drawPile = state.drawPile;
      let discardPile = state.discardPile;
      const events: DomainEvent[] = [];

      if (drawPile.length === 0) {
        if (discardPile.length <= 1) {
          return err(state, 'DECK_EMPTY', 'No quedan cartas en el mazo ni en el pozo para rebarajar.');
        }
        const topDiscard = discardPile[discardPile.length - 1]!;
        const toReshuffle = discardPile.slice(0, -1);
        drawPile = shuffleCards(toReshuffle, rng);
        discardPile = [topDiscard];
        events.push({ type: 'DECK_RESHUFFLED', newDrawPileCount: drawPile.length });
      }

      const drawnCard = drawPile[0]!;
      const nextDrawPile = drawPile.slice(1);
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex ? { ...p, hand: [...p.hand, drawnCard] } : p,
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
          drawPile: nextDrawPile,
          discardPile,
          players: nextPlayers,
          lastDrawnCardId: drawnCard.id,
          lastDrawSource: 'DECK',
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
        i === state.activePlayerIndex ? { ...p, hand: [...p.hand, drawnCard] } : p,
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
        return err(
          state,
          'FIRST_LAP_MELD_FORBIDDEN',
          'Primera vuelta: nadie se baja todavía.',
        );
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

      const nextHand = player.hand.filter((c) => !usedIds.has(c.id));
      const nextPlayers = state.players.map((p, i) =>
        i === state.activePlayerIndex
          ? {
              ...p,
              hand: nextHand,
              hasMelded: true,
              meldedOnTurnNumber: state.roundTurnsCompleted,
              stagingProgress: { filled: 0, total: 0 },
            }
          : p,
      );

      const events: DomainEvent[] = [
        {
          type: 'PLAYER_MELDED',
          playerId: player.id,
          meldIds: createdMelds.map((m) => m.id),
        },
      ];

      const intermediateState: GameState = {
        ...state,
        players: nextPlayers,
        tableMelds: [...state.tableMelds, ...createdMelds],
        nextMeldSeq: meldSeq,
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
        return err(state, 'INVALID_PHASE', 'Solo puedes agregar cartas después de robar en tu turno.');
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
      const nextPlayers = state.players.map((p, i) =>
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
      };

      if (nextHand.length === 0) {
        return finishRound(intermediateState, player.id, events);
      }

      if (nextHand.length === 1) {
        events.push({ type: 'ONE_CARD_LEFT', playerId: player.id });
      }

      const nextPlayerIndex = getNextPlayerIndex(
        state.activePlayerIndex,
        state.turnDirection,
        state.players.length,
      );
      const nextPlayer = nextPlayers[nextPlayerIndex]!;
      events.push({ type: 'TURN_CHANGED', nextPlayerId: nextPlayer.id });

      return {
        ok: true,
        state: {
          ...intermediateState,
          phase: 'TURN_WAIT_DRAW',
          activePlayerIndex: nextPlayerIndex,
          roundTurnsCompleted: state.roundTurnsCompleted + 1,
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
