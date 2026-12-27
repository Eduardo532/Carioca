import { describe, expect, it } from 'vitest';
import {
  CLASSIC_PRESETS,
  chooseClassicBotCommand,
  createMatch,
  createSeededRng,
  projectPlayerView,
  simulateBatch,
  type Card,
  type GameState,
  type MatchConfig,
  type Rank,
  type RegularSuit,
} from '../../src/index.js';

const CODE_TO_SUIT: Record<string, RegularSuit> = {
  H: 'HEARTS',
  D: 'DIAMONDS',
  C: 'CLUBS',
  S: 'SPADES',
};

function card(id: string): Card {
  const [deck, suitCode, rankStr] = id.split('-');
  const deckIndex = Number(deck) as 0 | 1;
  if (suitCode === 'JK') return { id, suit: 'JOKER', rank: 0, deckIndex };
  return { id, suit: CODE_TO_SUIT[suitCode!]!, rank: Number(rankStr) as Rank, deckIndex };
}

const CLASSIC_FULL_CONFIG: MatchConfig = {
  mode: 'CLASSIC',
  scoringMode: 'CLASSIC',
  roundNumbers: [...CLASSIC_PRESETS.COMPLETA],
  turnTimeSeconds: 45,
  jokersPerDeckPair: 4,
};

describe('Clásico Bot AI & Simulador Headless', () => {
  it('toma un comodín del pozo cuando la ronda los permite', () => {
    const rng = createSeededRng(11);
    const created = createMatch(
      CLASSIC_FULL_CONFIG,
      [
        { id: 'b1', name: 'Bot 1', isBot: true },
        { id: 'b2', name: 'Bot 2', isBot: true },
      ],
      rng,
    );
    const state: GameState = {
      ...created.state,
      phase: 'TURN_WAIT_DRAW',
      activePlayerIndex: 0,
      discardPile: [card('0-JK-1')],
    };

    const view = projectPlayerView(state, 'b1');
    expect(chooseClassicBotCommand(view)).toEqual({
      type: 'DRAW_FROM_DISCARD',
      playerId: 'b1',
    });
  });

  it('se baja automáticamente en cuanto cumple el contrato tras la primera vuelta', () => {
    const rng = createSeededRng(12);
    const created = createMatch(
      CLASSIC_FULL_CONFIG,
      [
        { id: 'b1', name: 'Bot 1', isBot: true },
        { id: 'b2', name: 'Bot 2', isBot: true },
      ],
      rng,
    );
    const state: GameState = {
      ...created.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 0,
      roundTurnsCompleted: 2,
      players: [
        {
          ...created.state.players[0]!,
          hand: [
            card('0-H-4'), card('0-S-4'), card('0-D-4'),
            card('0-H-10'), card('0-S-10'), card('0-D-10'),
            card('0-C-2'),
          ],
        },
        created.state.players[1]!,
      ],
    };

    const view = projectPlayerView(state, 'b1');
    const cmd = chooseClassicBotCommand(view);
    expect(cmd?.type).toBe('MELD_CONTRACT');
  });

  it('agrega cartas más caras primero cuando ya está bajado', () => {
    const rng = createSeededRng(13);
    const created = createMatch(
      CLASSIC_FULL_CONFIG,
      [
        { id: 'b1', name: 'Bot 1', isBot: true },
        { id: 'b2', name: 'Bot 2', isBot: true },
      ],
      rng,
    );
    const state: GameState = {
      ...created.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 0,
      roundTurnsCompleted: 4,
      tableMelds: [
        {
          id: 'meld-aces',
          ownerId: 'b1',
          kind: 'TRIO',
          suit: null,
          trioRank: 1,
          cards: [card('0-H-1'), card('0-S-1'), card('0-D-1')],
          resolvedRanks: [1, 1, 1],
        },
        {
          id: 'meld-twos',
          ownerId: 'b1',
          kind: 'TRIO',
          suit: null,
          trioRank: 2,
          cards: [card('0-H-2'), card('0-S-2'), card('0-D-2')],
          resolvedRanks: [2, 2, 2],
        },
      ],
      players: [
        {
          ...created.state.players[0]!,
          hasMelded: true,
          meldedOnTurnNumber: 2,
          hand: [card('0-C-2'), card('0-C-1'), card('0-C-9')],
        },
        created.state.players[1]!,
      ],
    };

    const view = projectPlayerView(state, 'b1');
    const cmd = chooseClassicBotCommand(view);
    expect(cmd).toEqual({
      type: 'LAY_OFF',
      playerId: 'b1',
      cardId: '0-C-1', // As (20 pts) antes que el 2 (2 pts)
      meldId: 'meld-aces',
      preferredSide: 'AUTO',
    });
  });

  it('simula 25 partidas completas de 10 rondas (2 a 6 bots) con 0 errores e invariantes intactas', () => {
    const summary = simulateBatch(25, CLASSIC_FULL_CONFIG, 1000, 4000);
    expect(summary.failures).toEqual([]);
    expect(summary.passedMatches).toBe(25);
    expect(summary.totalRounds).toBe(250);
  });
});
