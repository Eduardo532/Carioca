import type {
  Card,
  ContractDefinition,
  ContractRequirement,
  Rank,
  RegularSuit,
  ScoringMode,
} from '../model/types.js';
import { REGULAR_SUITS } from '../deck/deck.js';
import { calculateHandPoints, isJoker } from '../rules/scoring.js';
import { MAX_JOKERS_ON_CONTRACT_MELD, validateContractMeld } from '../rules/validators.js';

interface CandidateGroup {
  readonly cards: readonly Card[];
  readonly jokerCount: number;
  readonly trioRank: Rank | null;
}

function getUnusedJokers(hand: readonly Card[], usedIds: ReadonlySet<string>): Card[] {
  return hand.filter((c) => isJoker(c) && !usedIds.has(c.id));
}

/**
 * Genera candidatos de trío de largo exacto usando solo cartas disponibles.
 * Deduplica copias idénticas de (suit, rank) para evitar ramas simétricas.
 */
function generateTrioCandidates(
  hand: readonly Card[],
  usedIds: ReadonlySet<string>,
  usedTrioRanks: ReadonlySet<number>,
  exactLength: number,
  allowJoker: boolean,
): CandidateGroup[] {
  const candidates: CandidateGroup[] = [];
  const available = hand.filter((c) => !usedIds.has(c.id));
  const jokers = available.filter((c) => isJoker(c));
  const firstJoker = allowJoker ? jokers[0] : undefined;

  const byRank = new Map<Rank, Card[]>();
  for (const card of available) {
    if (isJoker(card)) continue;
    if (usedTrioRanks.has(card.rank)) continue;
    const list = byRank.get(card.rank);
    if (list) {
      list.push(card);
    } else {
      byRank.set(card.rank, [card]);
    }
  }

  for (const [rank, cardsOfRank] of byRank.entries()) {
    // 0 comodines: elegir exactLength cartas deduplicando por firma de pintas ordenadas
    if (cardsOfRank.length >= exactLength) {
      const seenSuitCombos = new Set<string>();
      const combo: Card[] = [];
      const pick = (startIdx: number) => {
        if (combo.length === exactLength) {
          const sig = combo
            .map((c) => c.suit)
            .sort()
            .join(',');
          if (!seenSuitCombos.has(sig)) {
            seenSuitCombos.add(sig);
            candidates.push({ cards: [...combo], jokerCount: 0, trioRank: rank });
          }
          return;
        }
        for (let i = startIdx; i < cardsOfRank.length; i++) {
          combo.push(cardsOfRank[i]!);
          pick(i + 1);
          combo.pop();
        }
      };
      pick(0);
    }

    // 1 comodín: elegir exactLength - 1 cartas naturales + 1 comodín
    if (firstJoker && cardsOfRank.length >= exactLength - 1) {
      const seenSuitCombos = new Set<string>();
      const combo: Card[] = [];
      const need = exactLength - 1;
      const pick = (startIdx: number) => {
        if (combo.length === need) {
          const sig = combo
            .map((c) => c.suit)
            .sort()
            .join(',');
          if (!seenSuitCombos.has(sig)) {
            seenSuitCombos.add(sig);
            candidates.push({
              cards: [...combo, firstJoker],
              jokerCount: 1,
              trioRank: rank,
            });
          }
          return;
        }
        for (let i = startIdx; i < cardsOfRank.length; i++) {
          combo.push(cardsOfRank[i]!);
          pick(i + 1);
          combo.pop();
        }
      };
      pick(0);
    }
  }

  return candidates;
}

/**
 * Genera candidatos de escala circular de largo exacto usando cartas disponibles.
 * Para cada (suit, rank) elige la primera copia disponible (las copias de baraja 0 y 1 son equivalentes).
 */
function generateRunCandidates(
  hand: readonly Card[],
  usedIds: ReadonlySet<string>,
  exactLength: number,
  allowJoker: boolean,
): CandidateGroup[] {
  const candidates: CandidateGroup[] = [];
  const available = hand.filter((c) => !usedIds.has(c.id));
  const firstJoker = allowJoker ? available.find((c) => isJoker(c)) : undefined;

  const bySuitAndRank = new Map<RegularSuit, Map<number, Card>>();
  for (const suit of REGULAR_SUITS) {
    bySuitAndRank.set(suit, new Map());
  }

  for (const card of available) {
    if (isJoker(card)) continue;
    const suitMap = bySuitAndRank.get(card.suit as RegularSuit);
    if (suitMap && !suitMap.has(card.rank)) {
      suitMap.set(card.rank, card);
    }
  }

  const seenCardSets = new Set<string>();

  for (const suit of REGULAR_SUITS) {
    const suitMap = bySuitAndRank.get(suit)!;
    if (suitMap.size < exactLength - (firstJoker ? 1 : 0)) continue;

    for (let startRank = 1; startRank <= 13; startRank++) {
      const present: Card[] = [];
      let missingCount = 0;

      for (let offset = 0; offset < exactLength; offset++) {
        const rank = ((startRank - 1 + offset) % 13) + 1;
        const card = suitMap.get(rank);
        if (card) {
          present.push(card);
        } else {
          missingCount++;
          if (missingCount > 1) break;
        }
      }

      if (missingCount === 0) {
        const key = present
          .map((c) => c.id)
          .sort()
          .join('|');
        if (!seenCardSets.has(key)) {
          seenCardSets.add(key);
          candidates.push({ cards: present, jokerCount: 0, trioRank: null });
        }
      } else if (missingCount === 1 && firstJoker) {
        const withJoker = [...present, firstJoker];
        const key = withJoker
          .map((c) => c.id)
          .sort()
          .join('|');
        if (!seenCardSets.has(key)) {
          seenCardSets.add(key);
          candidates.push({ cards: withJoker, jokerCount: 1, trioRank: null });
        }
      }
    }
  }

  return candidates;
}

function solveDirtyRun(hand: readonly Card[]): Card[][] | null {
  const byRank = new Map<number, Card>();
  for (const card of hand) {
    if (isJoker(card)) continue;
    if (!byRank.has(card.rank)) {
      byRank.set(card.rank, card);
    }
  }
  if (byRank.size < 13) return null;
  const run: Card[] = [];
  for (let r = 1; r <= 13; r++) {
    run.push(byRank.get(r)!);
  }
  return [run];
}

function solveRoyalRun(hand: readonly Card[]): Card[][] | null {
  for (const suit of REGULAR_SUITS) {
    const byRank = new Map<number, Card>();
    for (const card of hand) {
      if (isJoker(card) || card.suit !== suit) continue;
      if (!byRank.has(card.rank)) {
        byRank.set(card.rank, card);
      }
    }
    if (byRank.size === 13) {
      const run: Card[] = [];
      for (let r = 1; r <= 13; r++) {
        run.push(byRank.get(r)!);
      }
      return [run];
    }
  }
  return null;
}

function generateCandidatesForReq(
  req: ContractRequirement,
  hand: readonly Card[],
  usedIds: ReadonlySet<string>,
  usedTrioRanks: ReadonlySet<number>,
  allowJoker: boolean,
): CandidateGroup[] {
  if (req.kind === 'TRIO') {
    return generateTrioCandidates(hand, usedIds, usedTrioRanks, req.exactLength, allowJoker);
  }
  if (req.kind === 'RUN') {
    return generateRunCandidates(hand, usedIds, req.exactLength, allowJoker);
  }
  return [];
}

/**
 * Solver del botón "Ayuda": encuentra una partición válida de la mano que cumpla
 * el contrato actual, priorizando usar menos comodines y bajar más puntos.
 * Devuelve null si la mano todavía no puede cumplir el contrato.
 */
export function findContractMelds(
  hand: readonly Card[],
  contract: ContractDefinition,
  scoringMode: ScoringMode = 'CLASSIC',
): readonly (readonly Card[])[] | null {
  const firstReq = contract.requirements[0];
  if (contract.requirements.length === 1 && firstReq?.kind === 'DIRTY_RUN') {
    return solveDirtyRun(hand);
  }
  if (contract.requirements.length === 1 && firstReq?.kind === 'ROYAL_RUN') {
    return solveRoyalRun(hand);
  }

  // Ordenar por ID para resultados 100% deterministas
  const sortedHand = [...hand].sort((a, b) => a.id.localeCompare(b.id));
  const usedIds = new Set<string>();
  const usedTrioRanks = new Set<number>();
  const chosen: Card[][] = [];

  let bestSolution: Card[][] | null = null;
  let bestJokersUsed = Number.POSITIVE_INFINITY;
  let bestMeldedPoints = -1;

  const totalRequirements = contract.requirements.length;
  const maxJokersAllowed = contract.allowJokers ? MAX_JOKERS_ON_CONTRACT_MELD : 0;

  const backtrack = (reqIdx: number, jokersUsed: number, meldedPoints: number) => {
    // Poda: si ya encontramos una solución con menos comodines, no explorar ramas con más comodines
    if (jokersUsed > bestJokersUsed) return;

    if (reqIdx === totalRequirements) {
      if (
        jokersUsed < bestJokersUsed ||
        (jokersUsed === bestJokersUsed && meldedPoints > bestMeldedPoints)
      ) {
        bestJokersUsed = jokersUsed;
        bestMeldedPoints = meldedPoints;
        bestSolution = chosen.map((g) => [...g]);
      }
      return;
    }

    const req = contract.requirements[reqIdx]!;
    const canUseJoker =
      contract.allowJokers &&
      jokersUsed < maxJokersAllowed &&
      getUnusedJokers(sortedHand, usedIds).length > 0;

    const candidates = generateCandidatesForReq(
      req,
      sortedHand,
      usedIds,
      usedTrioRanks,
      canUseJoker,
    );

    // Explorar primero candidatos con 0 comodines para acelerar la poda
    candidates.sort((a, b) => a.jokerCount - b.jokerCount);

    for (const candidate of candidates) {
      if (jokersUsed + candidate.jokerCount > maxJokersAllowed) continue;

      for (const card of candidate.cards) {
        usedIds.add(card.id);
      }
      if (candidate.trioRank !== null) {
        usedTrioRanks.add(candidate.trioRank);
      }
      chosen.push([...candidate.cards]);

      const groupPoints = calculateHandPoints(candidate.cards, scoringMode);
      backtrack(reqIdx + 1, jokersUsed + candidate.jokerCount, meldedPoints + groupPoints);

      chosen.pop();
      if (candidate.trioRank !== null) {
        usedTrioRanks.delete(candidate.trioRank);
      }
      for (const card of candidate.cards) {
        usedIds.delete(card.id);
      }
    }
  };

  backtrack(0, 0, 0);

  if (!bestSolution) return null;

  // Normalizar el orden visual de cada grupo usando el validador oficial
  const validation = validateContractMeld(contract, bestSolution);
  if (!validation.valid) return null;

  return validation.validatedGroups.map((g) => g.orderedCards);
}
