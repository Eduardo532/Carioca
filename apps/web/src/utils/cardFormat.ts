import type { Card, Rank, Suit } from '@carioca/game-engine';

export const BOT_NAMES = ['Sofi', 'Mateo', 'Vale', 'Tomi', 'Cami'] as const;

export const SUIT_SYMBOL: Record<Suit, string> = {
  HEARTS: '♥',
  DIAMONDS: '♦',
  CLUBS: '♣',
  SPADES: '♠',
  JOKER: '★',
};

export const SUIT_SORT_ORDER: Record<Suit, number> = {
  SPADES: 0,
  HEARTS: 1,
  CLUBS: 2,
  DIAMONDS: 3,
  JOKER: 4,
};

export function formatRank(rank: Rank): string {
  switch (rank) {
    case 0:
      return 'JK';
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function formatCardShort(card: Card): string {
  if (card.suit === 'JOKER' || card.rank === 0) return 'Comodín';
  return `${formatRank(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'HEARTS' || suit === 'DIAMONDS';
}

export type HandSortMode = 'RANK' | 'SUIT';

export function sortHandCards(cards: readonly Card[], mode: HandSortMode): Card[] {
  return [...cards].sort((a, b) => {
    if (a.suit === 'JOKER' && b.suit !== 'JOKER') return 1;
    if (b.suit === 'JOKER' && a.suit !== 'JOKER') return -1;

    if (mode === 'SUIT') {
      const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
      if (suitDiff !== 0) return suitDiff;
      const rankDiff = a.rank - b.rank;
      if (rankDiff !== 0) return rankDiff;
      return a.id.localeCompare(b.id);
    }

    const rankDiff = a.rank - b.rank;
    if (rankDiff !== 0) return rankDiff;
    const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return a.id.localeCompare(b.id);
  });
}

export function getRequirementLabel(kind: string, index: number, exactLength: number): string {
  switch (kind) {
    case 'TRIO':
      return `TRÍO ${index + 1}`;
    case 'RUN':
      return `ESCALA ${index + 1}`;
    case 'DIRTY_RUN':
      return `ESCALA SUCIA (${exactLength})`;
    case 'ROYAL_RUN':
      return `ESCALA REAL (${exactLength})`;
    default:
      return `JUEGO ${index + 1}`;
  }
}
