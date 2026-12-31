import { REGULAR_SUITS } from '../deck/deck.js';
import type {
  Card,
  ContractDefinition,
  GameCommand,
  PlayerGameView,
  RegularSuit,
} from '../model/types.js';
import { getCardPoints, isJoker } from '../rules/scoring.js';
import { findCompatibleMeldsForCard } from '../rules/validators.js';
import { findContractMelds } from '../solver/autoMeldSolver.js';

export interface HandEvalContext {
  readonly seatIndex?: number;
  readonly playerBias?: number;
  readonly roundTurnsCompleted?: number;
}

/**
 * Evalúa qué tan cerca está una mano de cumplir el contrato actual.
 * Función 100% pura, determinista y portable 1:1 a Kotlin.
 */
export function evaluateHandForContract(
  hand: readonly Card[],
  contract: ContractDefinition,
  ctx: HandEvalContext = {},
): number {
  const seatIndex = ctx.seatIndex ?? 0;
  const firstReq = contract.requirements[0];

  // Ronda 9: Escala sucia (A-K cualquier pinta, sin comodines)
  if (contract.requirements.length === 1 && firstReq?.kind === 'DIRTY_RUN') {
    const rankCounts = new Map<number, number>();
    for (const card of hand) {
      if (isJoker(card)) continue;
      rankCounts.set(card.rank, (rankCounts.get(card.rank) ?? 0) + 1);
    }
    let duplicates = 0;
    for (const count of rankCounts.values()) {
      if (count > 1) duplicates += count - 1;
    }
    return rankCounts.size * 30 - duplicates * 8;
  }

  // Ronda 10: Escala real (A-K una sola pinta, sin comodines)
  // Con 2 barajas hay 2 copias completas por pinta y máx. 6 jugadores:
  // asignar seatIndex % 4 garantiza <= 2 bots por pinta, haciendo imposible el bloqueo
  // siempre que nadie acapare duplicados del mismo rango.
  if (contract.requirements.length === 1 && firstReq?.kind === 'ROYAL_RUN') {
    const assignedSuitIdx = seatIndex % 4;
    let bestSuitScore = Number.NEGATIVE_INFINITY;

    for (let sIdx = 0; sIdx < REGULAR_SUITS.length; sIdx++) {
      const suit = REGULAR_SUITS[sIdx]!;
      const rankCounts = new Map<number, number>();
      for (const card of hand) {
        if (!isJoker(card) && card.suit === suit) {
          rankCounts.set(card.rank, (rankCounts.get(card.rank) ?? 0) + 1);
        }
      }
      let duplicates = 0;
      for (const count of rankCounts.values()) {
        if (count > 1) duplicates += count - 1;
      }

      let score = rankCounts.size * 30 - duplicates * 20;
      if (sIdx === assignedSuitIdx) {
        score += 220;
      }
      if (score > bestSuitScore) bestSuitScore = score;
    }
    return bestSuitScore;
  }

  const neededTrios = contract.requirements.filter((r) => r.kind === 'TRIO').length;
  const neededRuns = contract.requirements.filter((r) => r.kind === 'RUN');

  let score = 0;

  // Valorar comodines si la ronda los permite
  let jokerCount = 0;
  for (const card of hand) {
    if (isJoker(card)) jokerCount++;
  }
  if (contract.allowJokers) {
    score += Math.min(jokerCount, 2) * 28;
  }

  // 1) Progreso hacia Tríos: contar multiplicidad por rango
  if (neededTrios > 0) {
    const rankCounts = new Map<number, number>();
    for (const card of hand) {
      if (isJoker(card)) continue;
      rankCounts.set(card.rank, (rankCounts.get(card.rank) ?? 0) + 1);
    }

    const rankScores: number[] = [];
    for (const count of rankCounts.values()) {
      if (count >= 3) {
        rankScores.push(36);
      } else if (count === 2) {
        rankScores.push(16);
      }
    }
    rankScores.sort((a, b) => b - a);
    for (let i = 0; i < Math.min(neededTrios, rankScores.length); i++) {
      score += rankScores[i]!;
    }
    // Bono menor a un par extra de respaldo para no depender de un solo rango bloqueado
    if (rankScores.length > neededTrios) {
      score += rankScores[neededTrios]! * 0.35;
    }
  }

  // 2) Progreso hacia Escalas: evaluar ventanas circulares de largo requerido por pinta
  if (neededRuns.length > 0) {
    const targetLen = neededRuns[0]!.exactLength;
    const bySuit = new Map<RegularSuit, Set<number>>();
    for (const suit of REGULAR_SUITS) {
      bySuit.set(suit, new Set());
    }
    for (const card of hand) {
      if (isJoker(card)) continue;
      bySuit.get(card.suit as RegularSuit)?.add(card.rank);
    }

    const assignedSuitIdx = seatIndex % 4;
    const windowScores: number[] = [];
    for (let sIdx = 0; sIdx < REGULAR_SUITS.length; sIdx++) {
      const suit = REGULAR_SUITS[sIdx]!;
      const ranks = bySuit.get(suit)!;
      if (ranks.size === 0) continue;

      let bestInSuit = 0;
      for (let start = 1; start <= 13; start++) {
        let hits = 0;
        for (let offset = 0; offset < targetLen; offset++) {
          const r = ((start - 1 + offset) % 13) + 1;
          if (ranks.has(r)) hits++;
        }
        if (hits > bestInSuit) bestInSuit = hits;
      }

      if (targetLen >= 6) {
        // Escalas largas de Modo Turbo (Escala de 7 y Escala de 8): recompensa granular por cada carta
        const diversityBonus = sIdx === assignedSuitIdx ? 12 : 0;
        windowScores.push(bestInSuit * 16 + diversityBonus);
      } else if (bestInSuit >= targetLen) {
        windowScores.push(44);
      } else if (bestInSuit === targetLen - 1) {
        windowScores.push(24);
      } else if (bestInSuit === targetLen - 2 && targetLen >= 4) {
        windowScores.push(10);
      }
    }

    windowScores.sort((a, b) => b - a);
    for (let i = 0; i < Math.min(neededRuns.length, windowScores.length); i++) {
      score += windowScores[i]!;
    }
  }

  return score;
}

function getPlayerBias(playerId: string): number {
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return hash % 13;
}

function chooseBestDiscard(
  view: PlayerGameView,
  hand: readonly Card[],
  avoidCardId: string | null = null,
): Card {
  if (hand.length === 1) {
    return hand[0]!;
  }

  // Si ya está bajado, botar siempre la carta más cara (evitando botar comodín si hay otra opción)
  if (view.myHasMelded) {
    const sorted = [...hand].sort((a, b) => {
      const aJk = isJoker(a) ? 1 : 0;
      const bJk = isJoker(b) ? 1 : 0;
      if (aJk !== bJk) return aJk - bJk;
      const ptsDiff =
        getCardPoints(b, view.config.scoringMode) - getCardPoints(a, view.config.scoringMode);
      if (ptsDiff !== 0) return ptsDiff;
      return a.id.localeCompare(b.id);
    });
    return sorted[0]!;
  }

  const seatIndex = Math.max(
    0,
    view.players.findIndex((p) => p.id === view.viewerId),
  );
  const playerBias = getPlayerBias(view.viewerId);
  const evalCtx: HandEvalContext = {
    seatIndex,
    playerBias,
    roundTurnsCompleted: view.roundTurnsCompleted,
  };

  // Solo priorizar botar cartas caras defensivamente cuando alguien ya bajó o le quedan <= 4 cartas
  const defensiveMode = view.players.some(
    (p) => p.id !== view.viewerId && (p.hasMelded || p.cardCount <= 4),
  );
  const turnRotation = Math.floor(view.roundTurnsCompleted / 12);

  let bestCard = hand[0]!;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < hand.length; i++) {
    const candidate = hand[i]!;
    const remaining = hand.filter((_, idx) => idx !== i);

    let keepScore = evaluateHandForContract(remaining, view.contract, evalCtx);

    // Penalizar fuertemente botar comodines cuando la ronda los usa
    if (isJoker(candidate) && view.contract.allowJokers) {
      keepScore -= 120;
    }

    if (defensiveMode) {
      keepScore += getCardPoints(candidate, view.config.scoringMode) * 0.45;
    } else {
      // Diversidad natural entre bots en descartes de cartas sueltas para evitar atrapar solo rangos bajos
      const rotationTie = ((candidate.rank + playerBias + turnRotation) % 13) * 0.05;
      keepScore += rotationTie;
    }

    // Evitar devolver exactamente la carta que se acaba de robar del POZO (previene bucles)
    if (avoidCardId !== null && candidate.id === avoidCardId) {
      keepScore -= 50;
    }

    if (
      keepScore > bestScore ||
      (keepScore === bestScore && candidate.id.localeCompare(bestCard.id) < 0)
    ) {
      bestScore = keepScore;
      bestCard = candidate;
    }
  }

  return bestCard;
}

function pickBestTurboAttackTarget(
  view: PlayerGameView,
  minCards = 1,
): string | null {
  const candidates = view.players.filter(
    (p) => p.id !== view.viewerId && p.cardCount >= minCards,
  );
  if (candidates.length === 0) return null;

  // Preferir rivales sin escudo y más cerca de ganar (bajados o con menos cartas)
  const sorted = [...candidates].sort((a, b) => {
    const shieldDiff = (a.hasShield ? 1 : 0) - (b.hasShield ? 1 : 0);
    if (shieldDiff !== 0) return shieldDiff;
    const meldedDiff = (b.hasMelded ? 1 : 0) - (a.hasMelded ? 1 : 0);
    if (meldedDiff !== 0) return meldedDiff;
    return a.cardCount - b.cardCount;
  });
  return sorted[0]!.id;
}

function chooseTurboActionCommand(view: PlayerGameView): GameCommand | null {
  if (view.config.mode !== 'TURBO' || view.actionUsedThisTurn || view.myActionCards.length === 0) {
    return null;
  }
  const playerId = view.viewerId;

  // 1) Escudo defensivo si no tenemos escudo activo
  const shieldCard = view.myActionCards.find((a) => a.type === 'ESCUDO');
  if (shieldCard && !view.myHasShield) {
    return { type: 'PLAY_ACTION_CARD', playerId, actionCardId: shieldCard.id };
  }

  // 2) Descarga contra el siguiente jugador
  const descarga = view.myActionCards.find((a) => a.type === 'DESCARGA');
  if (descarga) {
    return { type: 'PLAY_ACTION_CARD', playerId, actionCardId: descarga.id };
  }

  // 3) Bomba contra el líder / rival con menos cartas (si hay cartas en el mazo)
  const bomba = view.myActionCards.find((a) => a.type === 'BOMBA');
  if (bomba && view.drawPileCount >= 4) {
    const targetId = pickBestTurboAttackTarget(view, 3);
    if (targetId) {
      return {
        type: 'PLAY_ACTION_CARD',
        playerId,
        actionCardId: bomba.id,
        targetPlayerId: targetId,
      };
    }
  }

  // 4) Atraco (robar carta elegida) si hay cartas en el mazo para reponer al rival
  const atraco = view.myActionCards.find((a) => a.type === 'ATRACO');
  if (atraco && view.drawPileCount >= 2) {
    const targetId = pickBestTurboAttackTarget(view, 1);
    if (targetId) {
      return {
        type: 'PLAY_ACTION_CARD',
        playerId,
        actionCardId: atraco.id,
        targetPlayerId: targetId,
        targetCardIndex: 0,
      };
    }
  }

  // 5) Cambiazo: botar 3 cartas menos útiles si aún no se baja y tiene mano >= 5
  const cambiazo = view.myActionCards.find((a) => a.type === 'CAMBIAZO');
  if (cambiazo && !view.myHasMelded && view.myHand.length >= 5 && view.drawPileCount >= 4) {
    const nonJokers = view.myHand.filter((c) => !isJoker(c));
    if (nonJokers.length >= 3) {
      const picks: string[] = [];
      let remaining = [...view.myHand];
      for (let i = 0; i < 3; i++) {
        const worst = chooseBestDiscard(view, remaining, null);
        picks.push(worst.id);
        remaining = remaining.filter((c) => c.id !== worst.id);
      }
      return {
        type: 'PLAY_ACTION_CARD',
        playerId,
        actionCardId: cambiazo.id,
        discardCardIds: picks,
      };
    }
  }

  // 6) Intercambio si aún no está bajado y tiene >= 2 cartas
  const intercambio = view.myActionCards.find((a) => a.type === 'INTERCAMBIO');
  if (intercambio && !view.myHasMelded && view.myHand.length >= 2) {
    const targetId = pickBestTurboAttackTarget(view, 1);
    if (targetId) {
      return {
        type: 'PLAY_ACTION_CARD',
        playerId,
        actionCardId: intercambio.id,
        targetPlayerId: targetId,
      };
    }
  }

  // 7) Reversa
  const reversa = view.myActionCards.find((a) => a.type === 'REVERSA');
  if (reversa) {
    return { type: 'PLAY_ACTION_CARD', playerId, actionCardId: reversa.id };
  }

  // 8) Remezón cuando el mazo está bajo
  const remezon = view.myActionCards.find((a) => a.type === 'REMEZON');
  if (remezon && view.drawPileCount < 20) {
    return { type: 'PLAY_ACTION_CARD', playerId, actionCardId: remezon.id };
  }

  return null;
}

/**
 * Decide la próxima acción legal de un bot (Clásico y Turbo) usando EXCLUSIVAMENTE PlayerGameView
 * (nunca ve cartas privadas de rivales ni el contenido del mazo).
 */
export function chooseClassicBotCommand(view: PlayerGameView): GameCommand | null {
  const playerId = view.viewerId;

  if (view.phase === 'REVIEW_PHASE') {
    const me = view.players.find((p) => p.id === playerId);
    if (me && !me.isReadyForRound) {
      return { type: 'MARK_READY', playerId };
    }
    return null;
  }

  if (!view.isMyTurn) {
    return null;
  }

  if (view.phase === 'TURN_WAIT_DRAW') {
    // En Turbo: jugar Visión antes de robar si la tenemos en mano
    if (view.config.mode === 'TURBO' && !view.actionUsedThisTurn) {
      const vision = view.myActionCards.find((a) => a.type === 'VISION');
      if (vision && view.drawPileCount >= 3) {
        return { type: 'PLAY_ACTION_CARD', playerId, actionCardId: vision.id };
      }
    }

    const top = view.discardTop;
    if (!top) {
      return { type: 'DRAW_FROM_DECK', playerId };
    }

    // Si no queda mazo ni forma de rebarajar, robar del pozo si está disponible
    if (view.drawPileCount === 0 && view.discardPrevious === null) {
      return { type: 'DRAW_FROM_DISCARD', playerId };
    }

    // Si ya está bajado (y puede agregar), tomar del pozo solo si se puede agregar a la mesa
    if (view.myHasMelded) {
      const canUseNow =
        findCompatibleMeldsForCard(view.tableMelds, top, view.contract.allowJokers).length > 0;
      return canUseNow
        ? { type: 'DRAW_FROM_DISCARD', playerId }
        : { type: 'DRAW_FROM_DECK', playerId };
    }

    // Si es comodín en ronda con comodines, siempre conviene tomarlo
    if (isJoker(top) && view.contract.allowJokers) {
      return { type: 'DRAW_FROM_DISCARD', playerId };
    }

    const seatIndex = Math.max(
      0,
      view.players.findIndex((p) => p.id === playerId),
    );
    const evalCtx: HandEvalContext = {
      seatIndex,
      playerBias: getPlayerBias(playerId),
      roundTurnsCompleted: view.roundTurnsCompleted,
    };
    const currentScore = evaluateHandForContract(view.myHand, view.contract, evalCtx);
    const handWithDiscard = [...view.myHand, top];

    // Si tomar del pozo completa el contrato de inmediato (y antes no lo tenía), tomarlo
    if (
      !view.isFirstLap &&
      findContractMelds(view.myHand, view.contract, view.config.scoringMode) === null &&
      findContractMelds(handWithDiscard, view.contract, view.config.scoringMode) !== null
    ) {
      return { type: 'DRAW_FROM_DISCARD', playerId };
    }

    // Evaluar si quedarse con `top` y botar la peor otra carta mejora estrictamente la mano
    const hypotheticalDiscard = chooseBestDiscard(view, handWithDiscard, top.id);
    if (hypotheticalDiscard.id !== top.id) {
      const afterHand = handWithDiscard.filter((c) => c.id !== hypotheticalDiscard.id);
      const afterScore = evaluateHandForContract(afterHand, view.contract, evalCtx);
      if (afterScore >= currentScore + 10) {
        return { type: 'DRAW_FROM_DISCARD', playerId };
      }
    }

    // En Modo Turbo: usar Robo ciego estratégicamente si hay un rival elegible y mazo suficiente
    if (
      view.config.mode === 'TURBO' &&
      view.myBlindStealsRemaining > 0 &&
      view.drawPileCount >= 2 &&
      view.roundTurnsCompleted % 3 === 1
    ) {
      const stealTargets = view.players
        .filter((p) => p.canBeBlindStolen)
        .sort((a, b) => a.cardCount - b.cardCount);
      if (stealTargets[0]) {
        return {
          type: 'BLIND_STEAL',
          playerId,
          targetPlayerId: stealTargets[0].id,
        };
      }
    }

    return { type: 'DRAW_FROM_DECK', playerId };
  }

  if (view.phase === 'TURN_PLAYING') {
    // 1) Intentar bajarse si corresponde (en Turbo también otorga +1 carta de acción)
    if (view.canMeldNow) {
      const solution = findContractMelds(view.myHand, view.contract, view.config.scoringMode);
      if (solution) {
        return {
          type: 'MELD_CONTRACT',
          playerId,
          groups: solution.map((group) => group.map((c) => c.id)),
        };
      }
    }

    // 2) En Modo Turbo, jugar carta de acción táctica si corresponde (máx 1 por turno)
    const turboAction = chooseTurboActionCommand(view);
    if (turboAction) {
      return turboAction;
    }

    // 3) Intentar agregar cartas a la mesa (priorizando las más caras)
    if (view.canLayOffNow) {
      const sortedHand = [...view.myHand].sort(
        (a, b) =>
          getCardPoints(b, view.config.scoringMode) - getCardPoints(a, view.config.scoringMode),
      );
      for (const card of sortedHand) {
        const compatible = findCompatibleMeldsForCard(
          view.tableMelds,
          card,
          view.contract.allowJokers,
        );
        if (compatible.length > 0) {
          return {
            type: 'LAY_OFF',
            playerId,
            cardId: card.id,
            meldId: compatible[0]!.id,
            preferredSide: 'AUTO',
          };
        }
      }
    }

    // 4) Botar la carta menos útil (solo evitamos re-botar cartas recién tomadas del POZO)
    const avoidId = view.lastDrawSource === 'DISCARD' ? view.lastDrawnCardId : null;
    const toDiscard = chooseBestDiscard(view, view.myHand, avoidId);
    return {
      type: 'DISCARD',
      playerId,
      cardId: toDiscard.id,
    };
  }

  return null;
}

export const chooseBotCommand = chooseClassicBotCommand;
