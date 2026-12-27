import type { ContractDefinition } from './types.js';

export const CLASSIC_CONTRACTS: readonly ContractDefinition[] = [
  {
    roundNumber: 1,
    id: 'TWO_TRIOS',
    label: '2 tríos',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 2,
    id: 'ONE_TRIO_ONE_RUN',
    label: '1 trío y 1 escala',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 3,
    id: 'TWO_RUNS',
    label: '2 escalas',
    requirements: [
      { kind: 'RUN', exactLength: 4 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 4,
    id: 'THREE_TRIOS',
    label: '3 tríos',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 5,
    id: 'TWO_TRIOS_ONE_RUN',
    label: '2 tríos y 1 escala',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 6,
    id: 'ONE_TRIO_TWO_RUNS',
    label: '1 trío y 2 escalas',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 4 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 7,
    id: 'THREE_RUNS',
    label: '3 escalas',
    requirements: [
      { kind: 'RUN', exactLength: 4 },
      { kind: 'RUN', exactLength: 4 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 8,
    id: 'FOUR_TRIOS',
    label: '4 tríos',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
    ],
    cardsPerPlayer: 12,
    allowJokers: true,
  },
  {
    roundNumber: 9,
    id: 'DIRTY_RUN',
    label: 'Escala sucia',
    requirements: [{ kind: 'DIRTY_RUN', exactLength: 13 }],
    cardsPerPlayer: 13,
    allowJokers: false,
  },
  {
    roundNumber: 10,
    id: 'ROYAL_RUN',
    label: 'Escala real',
    requirements: [{ kind: 'ROYAL_RUN', exactLength: 13 }],
    cardsPerPlayer: 13,
    allowJokers: false,
  },
];

export const TURBO_CONTRACTS: readonly ContractDefinition[] = [
  {
    roundNumber: 1,
    id: 'TURBO_TWO_TRIOS',
    label: '2 tríos',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 2,
    id: 'TURBO_TRIO_RUN4',
    label: '1 trío + escala de 4',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 3,
    id: 'TURBO_TWO_RUNS4',
    label: '2 escalas de 4',
    requirements: [
      { kind: 'RUN', exactLength: 4 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 4,
    id: 'TURBO_THREE_TRIOS',
    label: '3 tríos',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 5,
    id: 'TURBO_TWO_TRIOS_RUN4',
    label: '2 tríos + escala de 4',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 4 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 6,
    id: 'TURBO_TRIO_RUN5',
    label: '1 trío + escala de 5',
    requirements: [
      { kind: 'TRIO', exactLength: 3 },
      { kind: 'RUN', exactLength: 5 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 7,
    id: 'TURBO_TWO_RUNS5',
    label: '2 escalas de 5',
    requirements: [
      { kind: 'RUN', exactLength: 5 },
      { kind: 'RUN', exactLength: 5 },
    ],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 8,
    id: 'TURBO_RUN7',
    label: 'Escala de 7',
    requirements: [{ kind: 'RUN', exactLength: 7 }],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
  {
    roundNumber: 9,
    id: 'TURBO_RUN8',
    label: 'Escala de 8',
    requirements: [{ kind: 'RUN', exactLength: 8 }],
    cardsPerPlayer: 11,
    allowJokers: true,
  },
];

export const CLASSIC_PRESETS = {
  RAPIDA: [1, 2, 9],
  CASUAL: [2, 4, 6, 8, 10],
  COMPLETA: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
} as const;

export const TURBO_PRESETS = {
  EXPRESS: [1, 3, 5, 7, 9],
  COMPLETA: [1, 2, 3, 4, 5, 6, 7, 8, 9],
} as const;
