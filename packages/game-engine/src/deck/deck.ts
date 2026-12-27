import type { Card, Rank, RegularSuit, SeededRng } from '../model/types.js';

export const REGULAR_SUITS: readonly RegularSuit[] = ['HEARTS', 'DIAMONDS', 'CLUBS', 'SPADES'];

const SUIT_CODE: Record<RegularSuit, string> = {
  HEARTS: 'H',
  DIAMONDS: 'D',
  CLUBS: 'C',
  SPADES: 'S',
};

const REGULAR_RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

/**
 * Crea 2 barajas estándar de 52 cartas + cantidad configurable de comodines.
 * En Clásico rondas 1-8 son 4 comodines (108 cartas); en rondas 9-10 son 0 (104 cartas).
 */
export function createDoubleDeck(jokerCount: number): Card[] {
  const cards: Card[] = [];

  for (const deckIndex of [0, 1] as const) {
    for (const suit of REGULAR_SUITS) {
      for (const rank of REGULAR_RANKS) {
        cards.push({
          id: `${deckIndex}-${SUIT_CODE[suit]}-${rank}`,
          suit,
          rank,
          deckIndex,
        });
      }
    }
  }

  for (let i = 0; i < jokerCount; i++) {
    const deckIndex: 0 | 1 = i % 2 === 0 ? 0 : 1;
    cards.push({
      id: `${deckIndex}-JK-${Math.floor(i / 2) + 1}`,
      suit: 'JOKER',
      rank: 0,
      deckIndex,
    });
  }

  return cards;
}

/** Barajeo Fisher-Yates inmutable usando SeededRng determinista. */
export function shuffleCards(cards: readonly Card[], rng: SeededRng): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}
