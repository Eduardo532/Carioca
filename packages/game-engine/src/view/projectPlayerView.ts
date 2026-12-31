import type { GameState, OpponentPublicView, PlayerGameView } from '../model/types.js';
import {
  isTurboBlindStealEnabled,
  MAX_BLIND_STEALS_PER_ROUND,
} from '../reducer/classicReducer.js';
import { calculateHandPoints } from '../rules/scoring.js';

/**
 * Proyecta una vista segura para un jugador específico:
 * nunca expone las manos privadas, cartas de acción ni visión de los rivales, ni el orden del mazo.
 */
export function projectPlayerView(state: GameState, viewerId: string): PlayerGameView {
  const viewer = state.players.find((p) => p.id === viewerId);
  if (!viewer) {
    throw new RangeError(`Jugador no encontrado para proyectar vista: ${viewerId}`);
  }

  const activePlayer = state.players[state.activePlayerIndex]!;
  const dealerPlayer = state.players[state.dealerIndex]!;
  const isMyTurn = activePlayer.id === viewerId;
  const isFirstLap = state.roundTurnsCompleted < state.players.length;

  const canMeldNow =
    state.phase === 'TURN_PLAYING' && isMyTurn && !viewer.hasMelded && !isFirstLap;

  const canLayOffNow =
    state.phase === 'TURN_PLAYING' &&
    isMyTurn &&
    viewer.hasMelded &&
    viewer.meldedOnTurnNumber !== null &&
    state.roundTurnsCompleted > viewer.meldedOnTurnNumber;

  const blindStealsRemaining = Math.max(
    0,
    MAX_BLIND_STEALS_PER_ROUND - viewer.blindStealsUsedThisRound,
  );
  const viewerCanBlindStealNow =
    isTurboBlindStealEnabled(state.config) &&
    state.phase === 'TURN_WAIT_DRAW' &&
    isMyTurn &&
    blindStealsRemaining > 0;

  const players: OpponentPublicView[] = state.players.map((p, index) => ({
    id: p.id,
    name: p.name,
    isBot: p.isBot,
    cardCount: p.hand.length,
    hasMelded: p.hasMelded,
    isReadyForRound: p.isReadyForRound,
    totalScore: p.totalScore,
    roundScores: p.roundScores,
    stagingProgress: p.stagingProgress,
    isDealer: index === state.dealerIndex,
    isActive: index === state.activePlayerIndex,
    actionCardCount: p.actionCards.length,
    hasShield: p.hasShield,
    skipNextTurn: p.skipNextTurn,
    canBeBlindStolen:
      viewerCanBlindStealNow &&
      p.id !== viewerId &&
      p.hand.length > 0 &&
      viewer.lastBlindStealTargetId !== p.id,
  }));

  const discardLen = state.discardPile.length;
  const discardTop = discardLen >= 1 ? state.discardPile[discardLen - 1]! : null;
  const discardPrevious = discardLen >= 2 ? state.discardPile[discardLen - 2]! : null;

  const visionPeekCards =
    state.visionPeek && state.visionPeek.viewerId === viewerId
      ? state.visionPeek.cards
      : null;

  return {
    viewerId,
    config: state.config,
    phase: state.phase,
    currentRoundIndex: state.currentRoundIndex,
    totalRounds: state.config.roundNumbers.length,
    contract: state.contract,
    myHand: viewer.hand,
    myHandPoints: calculateHandPoints(viewer.hand, state.config.scoringMode),
    myHasMelded: viewer.hasMelded,
    myActionCards: viewer.actionCards,
    myHasShield: viewer.hasShield,
    myBlindStealsRemaining: blindStealsRemaining,
    myLastBlindStealTargetId: viewer.lastBlindStealTargetId,
    actionUsedThisTurn: state.actionUsedThisTurn,
    visionPeekCards,
    canMeldNow,
    canLayOffNow,
    isFirstLap,
    roundTurnsCompleted: state.roundTurnsCompleted,
    isMyTurn,
    activePlayerId: activePlayer.id,
    dealerPlayerId: dealerPlayer.id,
    turnDirection: state.turnDirection,
    drawPileCount: state.drawPile.length,
    discardTop,
    discardPrevious,
    tableMelds: state.tableMelds,
    lastDrawnCardId: isMyTurn ? state.lastDrawnCardId : null,
    lastDrawSource: isMyTurn ? state.lastDrawSource : null,
    players,
    roundHistory: state.roundHistory,
    winnerIds: state.winnerIds,
    isLastRound: state.currentRoundIndex + 1 >= state.config.roundNumbers.length,
  };
}
