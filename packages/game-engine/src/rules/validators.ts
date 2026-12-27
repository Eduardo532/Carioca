import type {
  Card,
  ContractDefinition,
  LayOffSide,
  MeldKind,
  Rank,
  RegularSuit,
  TableMeld,
} from '../model/types.js';
import { isJoker } from './scoring.js';

export const MAX_JOKERS_PER_MELD = 1;
export const MAX_JOKERS_ON_CONTRACT_MELD = 2;

export interface ValidTrioResult {
  readonly valid: true;
  readonly kind: 'TRIO';
  readonly rank: Rank;
  readonly jokerCount: number;
  readonly orderedCards: readonly Card[];
  readonly resolvedRanks: readonly number[];
}

export interface ValidRunResult {
  readonly valid: true;
  readonly kind: 'RUN' | 'DIRTY_RUN' | 'ROYAL_RUN';
  readonly suit: RegularSuit | null;
  readonly startRank: number;
  readonly jokerCount: number;
  readonly orderedCards: readonly Card[];
  readonly resolvedRanks: readonly number[];
}

export interface InvalidMeldResult {
  readonly valid: false;
  readonly reason: string;
}

export type MeldValidationResult = ValidTrioResult | ValidRunResult | InvalidMeldResult;

export interface MeldValidationOptions {
  readonly allowJokers?: boolean;
  readonly exactLength?: number;
  readonly preferredSide?: LayOffSide;
}

function hasDuplicateCardIds(cards: readonly Card[]): boolean {
  const seen = new Set<string>();
  for (const card of cards) {
    if (seen.has(card.id)) return true;
    seen.add(card.id);
  }
  return false;
}

export function validateTrio(
  cards: readonly Card[],
  options: MeldValidationOptions = {},
): ValidTrioResult | InvalidMeldResult {
  const allowJokers = options.allowJokers ?? true;

  if (cards.length < 3) {
    return { valid: false, reason: 'Un trío requiere al menos 3 cartas.' };
  }
  if (options.exactLength !== undefined && cards.length !== options.exactLength) {
    return {
      valid: false,
      reason: `Al bajarse, el trío debe tener exactamente ${options.exactLength} cartas.`,
    };
  }
  if (hasDuplicateCardIds(cards)) {
    return { valid: false, reason: 'Hay cartas duplicadas en el trío.' };
  }

  const jokers: Card[] = [];
  const naturals: Card[] = [];
  for (const card of cards) {
    if (isJoker(card)) {
      jokers.push(card);
    } else {
      naturals.push(card);
    }
  }

  if (!allowJokers && jokers.length > 0) {
    return { valid: false, reason: 'No se permiten comodines en esta ronda.' };
  }
  if (jokers.length > MAX_JOKERS_PER_MELD) {
    return { valid: false, reason: 'Máximo 1 comodín por juego.' };
  }
  if (naturals.length === 0) {
    return { valid: false, reason: 'Un trío debe tener al menos 2 cartas naturales.' };
  }

  const targetRank = naturals[0]!.rank;
  for (const card of naturals) {
    if (card.rank !== targetRank) {
      return { valid: false, reason: 'Todas las cartas naturales del trío deben tener el mismo número.' };
    }
  }

  const orderedCards = [...naturals, ...jokers];
  const resolvedRanks = orderedCards.map(() => targetRank);

  return {
    valid: true,
    kind: 'TRIO',
    rank: targetRank,
    jokerCount: jokers.length,
    orderedCards,
    resolvedRanks,
  };
}

export interface RunPlacement {
  readonly startRank: number;
  readonly suit: RegularSuit;
  readonly orderedCards: readonly Card[];
  readonly resolvedRanks: readonly number[];
  readonly jokerIndex: number | null;
}

/**
 * Encuentra todas las ubicaciones válidas de una escala circular (Q-K-A-2 permitida)
 * de la misma pinta con 0 o 1 comodín.
 */
export function findValidRunPlacements(
  cards: readonly Card[],
  options: MeldValidationOptions = {},
): { readonly placements: readonly RunPlacement[]; readonly reason?: string } {
  const allowJokers = options.allowJokers ?? true;

  if (cards.length < 4) {
    return { placements: [], reason: 'Una escala requiere al menos 4 cartas.' };
  }
  if (cards.length > 13) {
    return { placements: [], reason: 'Una escala no puede tener más de 13 cartas.' };
  }
  if (options.exactLength !== undefined && cards.length !== options.exactLength) {
    return {
      placements: [],
      reason: `Al bajarse, la escala debe tener exactamente ${options.exactLength} cartas.`,
    };
  }
  if (hasDuplicateCardIds(cards)) {
    return { placements: [], reason: 'Hay cartas duplicadas en la escala.' };
  }

  const jokers: Card[] = [];
  const naturals: Card[] = [];
  for (const card of cards) {
    if (isJoker(card)) {
      jokers.push(card);
    } else {
      naturals.push(card);
    }
  }

  if (!allowJokers && jokers.length > 0) {
    return { placements: [], reason: 'No se permiten comodines en esta ronda.' };
  }
  if (jokers.length > MAX_JOKERS_PER_MELD) {
    return { placements: [], reason: 'Máximo 1 comodín por juego.' };
  }
  if (naturals.length === 0) {
    return { placements: [], reason: 'Una escala requiere cartas naturales.' };
  }

  const suit = naturals[0]!.suit as RegularSuit;
  const byRank = new Map<number, Card>();
  for (const card of naturals) {
    if (card.suit !== suit) {
      return { placements: [], reason: 'Todas las cartas de una escala deben ser de la misma pinta.' };
    }
    if (byRank.has(card.rank)) {
      return { placements: [], reason: 'Una escala no puede repetir números.' };
    }
    byRank.set(card.rank, card);
  }

  const length = cards.length;
  const placements: RunPlacement[] = [];

  for (let startRank = 1; startRank <= 13; startRank++) {
    const windowRanks: number[] = [];
    for (let offset = 0; offset < length; offset++) {
      windowRanks.push(((startRank - 1 + offset) % 13) + 1);
    }

    const windowSet = new Set(windowRanks);
    let allFit = true;
    for (const rank of byRank.keys()) {
      if (!windowSet.has(rank)) {
        allFit = false;
        break;
      }
    }
    if (!allFit) continue;

    const orderedCards: Card[] = [];
    let jokerIndex: number | null = null;
    for (let i = 0; i < windowRanks.length; i++) {
      const rank = windowRanks[i]!;
      const natural = byRank.get(rank);
      if (natural) {
        orderedCards.push(natural);
      } else {
        orderedCards.push(jokers[0]!);
        jokerIndex = i;
      }
    }

    placements.push({
      startRank,
      suit,
      orderedCards,
      resolvedRanks: windowRanks,
      jokerIndex,
    });
  }

  if (placements.length === 0) {
    return { placements: [], reason: 'Las cartas no forman una secuencia consecutiva válida.' };
  }

  return { placements };
}

export function validateRun(
  cards: readonly Card[],
  options: MeldValidationOptions = {},
): ValidRunResult | InvalidMeldResult {
  const { placements, reason } = findValidRunPlacements(cards, options);
  if (placements.length === 0) {
    return { valid: false, reason: reason ?? 'Escala inválida.' };
  }

  const preferredSide = options.preferredSide ?? 'AUTO';
  let chosen = placements[0]!;

  if (placements.length > 1) {
    if (preferredSide === 'START') {
      chosen = placements.find((p) => p.jokerIndex === 0) ?? chosen;
    } else {
      // Por defecto ('END' / 'AUTO') preferimos colocar el comodín al extremo derecho si hay ambigüedad
      chosen =
        placements.find((p) => p.jokerIndex === cards.length - 1) ??
        placements.find((p) => p.startRank === 1) ??
        chosen;
    }
  }

  return {
    valid: true,
    kind: 'RUN',
    suit: chosen.suit,
    startRank: chosen.startRank,
    jokerCount: chosen.jokerIndex === null ? 0 : 1,
    orderedCards: chosen.orderedCards,
    resolvedRanks: chosen.resolvedRanks,
  };
}

export function validateDirtyRun(cards: readonly Card[]): ValidRunResult | InvalidMeldResult {
  if (cards.length !== 13) {
    return { valid: false, reason: 'La Escala sucia requiere exactamente 13 cartas (del As al Rey).' };
  }
  if (hasDuplicateCardIds(cards)) {
    return { valid: false, reason: 'Hay cartas duplicadas en la Escala sucia.' };
  }

  const byRank = new Map<number, Card>();
  for (const card of cards) {
    if (isJoker(card)) {
      return { valid: false, reason: 'La Escala sucia se juega sin comodines.' };
    }
    if (byRank.has(card.rank)) {
      return { valid: false, reason: 'La Escala sucia debe tener los 13 números sin repetir.' };
    }
    byRank.set(card.rank, card);
  }

  const orderedCards: Card[] = [];
  const resolvedRanks: number[] = [];
  for (let r = 1; r <= 13; r++) {
    const card = byRank.get(r);
    if (!card) {
      return { valid: false, reason: 'Faltan cartas para completar del As al Rey.' };
    }
    orderedCards.push(card);
    resolvedRanks.push(r);
  }

  return {
    valid: true,
    kind: 'DIRTY_RUN',
    suit: null,
    startRank: 1,
    jokerCount: 0,
    orderedCards,
    resolvedRanks,
  };
}

export function validateRoyalRun(cards: readonly Card[]): ValidRunResult | InvalidMeldResult {
  const dirtyCheck = validateDirtyRun(cards);
  if (!dirtyCheck.valid) {
    return {
      valid: false,
      reason: dirtyCheck.reason.replace('Escala sucia', 'Escala real'),
    };
  }

  const suit = dirtyCheck.orderedCards[0]!.suit as RegularSuit;
  for (const card of dirtyCheck.orderedCards) {
    if (card.suit !== suit) {
      return { valid: false, reason: 'La Escala real debe ser completa de una sola pinta.' };
    }
  }

  return {
    ...dirtyCheck,
    kind: 'ROYAL_RUN',
    suit,
  };
}

export function validateMeldByKind(
  kind: MeldKind,
  cards: readonly Card[],
  options: MeldValidationOptions = {},
): MeldValidationResult {
  switch (kind) {
    case 'TRIO':
      return validateTrio(cards, options);
    case 'RUN':
      return validateRun(cards, options);
    case 'DIRTY_RUN':
      return validateDirtyRun(cards);
    case 'ROYAL_RUN':
      return validateRoyalRun(cards);
  }
}

export type ContractValidationResult =
  | {
      readonly valid: true;
      readonly validatedGroups: readonly (ValidTrioResult | ValidRunResult)[];
      readonly totalJokersUsed: number;
    }
  | {
      readonly valid: false;
      readonly reason: string;
    };

export function validateContractMeld(
  contract: ContractDefinition,
  proposedGroups: readonly (readonly Card[])[],
): ContractValidationResult {
  if (proposedGroups.length !== contract.requirements.length) {
    return {
      valid: false,
      reason: `El contrato "${contract.label}" requiere exactamente ${contract.requirements.length} juego(s).`,
    };
  }

  const usedCardIds = new Set<string>();
  const usedTrioRanks = new Set<number>();
  const validatedGroups: (ValidTrioResult | ValidRunResult)[] = [];
  let totalJokersUsed = 0;

  for (let i = 0; i < contract.requirements.length; i++) {
    const req = contract.requirements[i]!;
    const group = proposedGroups[i]!;

    for (const card of group) {
      if (usedCardIds.has(card.id)) {
        return { valid: false, reason: 'No puedes usar la misma carta en dos juegos distintos.' };
      }
      usedCardIds.add(card.id);
    }

    const res = validateMeldByKind(req.kind, group, {
      allowJokers: contract.allowJokers,
      exactLength: req.exactLength,
    });

    if (!res.valid) {
      return { valid: false, reason: `Juego ${i + 1}: ${res.reason}` };
    }

    if (res.kind === 'TRIO') {
      if (usedTrioRanks.has(res.rank)) {
        return {
          valid: false,
          reason: 'No vale bajar dos tríos del mismo número.',
        };
      }
      usedTrioRanks.add(res.rank);
    }

    totalJokersUsed += res.jokerCount;
    validatedGroups.push(res);
  }

  if (!contract.allowJokers && totalJokersUsed > 0) {
    return { valid: false, reason: 'Esta ronda se juega sin comodines.' };
  }

  if (totalJokersUsed > MAX_JOKERS_ON_CONTRACT_MELD) {
    return {
      valid: false,
      reason: `Máximo ${MAX_JOKERS_ON_CONTRACT_MELD} comodines en total al bajarte.`,
    };
  }

  return {
    valid: true,
    validatedGroups,
    totalJokersUsed,
  };
}

export type LayOffValidationResult =
  | {
      readonly valid: true;
      readonly updatedCards: readonly Card[];
      readonly updatedResolvedRanks: readonly number[];
    }
  | {
      readonly valid: false;
      readonly reason: string;
    };

export function validateLayOff(
  meld: TableMeld,
  card: Card,
  options: { readonly allowJokers?: boolean; readonly preferredSide?: LayOffSide } = {},
): LayOffValidationResult {
  if (meld.kind === 'DIRTY_RUN' || meld.kind === 'ROYAL_RUN') {
    return { valid: false, reason: 'No se pueden agregar cartas a una escala de 13 cartas.' };
  }

  const combined = [...meld.cards, card];
  const res = validateMeldByKind(meld.kind, combined, {
    allowJokers: options.allowJokers ?? true,
    preferredSide: options.preferredSide ?? 'AUTO',
  });

  if (!res.valid) {
    return { valid: false, reason: res.reason };
  }

  return {
    valid: true,
    updatedCards: res.orderedCards,
    updatedResolvedRanks: res.resolvedRanks,
  };
}

export function findCompatibleMeldsForCard(
  tableMelds: readonly TableMeld[],
  card: Card,
  allowJokers = true,
): readonly TableMeld[] {
  return tableMelds.filter((meld) => validateLayOff(meld, card, { allowJokers }).valid);
}
