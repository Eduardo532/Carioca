import type { Card, ScoringMode } from '../model/types.js';

export function isJoker(card: Card): boolean {
  return card.suit === 'JOKER' || card.rank === 0;
}

/**
 * Puntaje de una carta al finalizar la ronda:
 * - Clásico: 2..10 = valor, J/Q/K = 10, As = 20, Comodín = 30
 * - Turbo:   2..10 = valor, J/Q/K = 10, As = 15, Comodín = 25
 */
export function getCardPoints(card: Card, scoringMode: ScoringMode = 'CLASSIC'): number {
  if (isJoker(card)) {
    return scoringMode === 'TURBO' ? 25 : 30;
  }
  if (card.rank === 1) {
    return scoringMode === 'TURBO' ? 15 : 20;
  }
  if (card.rank >= 11) {
    return 10;
  }
  return card.rank;
}

export function calculateHandPoints(
  hand: readonly Card[],
  scoringMode: ScoringMode = 'CLASSIC',
): number {
  let total = 0;
  for (const card of hand) {
    total += getCardPoints(card, scoringMode);
  }
  return total;
}
