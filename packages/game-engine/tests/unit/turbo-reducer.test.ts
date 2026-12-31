import { describe, expect, it } from 'vitest';
import {
  TURBO_PRESETS,
  createMatch,
  createSeededRng,
  projectPlayerView,
  reduceGameState,
  simulateBatch,
  verifyStateInvariants,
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

function turboConfig(overrides: Partial<MatchConfig> = {}): MatchConfig {
  return {
    mode: 'TURBO',
    scoringMode: 'TURBO',
    roundNumbers: [...TURBO_PRESETS.EXPRESS],
    turnTimeSeconds: 45,
    jokersPerDeckPair: 4,
    turbo: {
      initialCards: 11,
      actionCardsEnabled: true,
      blindStealEnabled: true,
    },
    ...overrides,
  };
}

describe('Modo Turbo — Robo ciego, Acciones, Privacidad y Recarga al bajarse', () => {
  it('reparte cartas configurables (9..12) y 1 carta de acción inicial por jugador', () => {
    const rng = createSeededRng(501);
    const { state } = createMatch(
      turboConfig({ turbo: { initialCards: 9, actionCardsEnabled: true, blindStealEnabled: true } }),
      [
        { id: 'p1', name: 'Eduardo', isBot: false },
        { id: 'p2', name: 'Amigo', isBot: false },
      ],
      rng,
    );

    expect(state.players.map((p) => p.hand.length)).toEqual([9, 9]);
    expect(state.players.map((p) => p.actionCards.length)).toEqual([1, 1]);
    expect(verifyStateInvariants(state)).toBeNull();
  });

  it('robo ciego repone al rival del mazo, prohíbe repetir rival consecutivo y respeta tope de 3 por ronda', () => {
    const rng = createSeededRng(502);
    const created = createMatch(
      turboConfig(),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
        { id: 'p3', name: 'C', isBot: false },
      ],
      rng,
    );
    let state: GameState = {
      ...created.state,
      phase: 'TURN_WAIT_DRAW',
      activePlayerIndex: 0,
    };

    // Robo 1 a p2 -> p1 gana 1 carta, p2 mantiene 11 cartas (repone del mazo)
    const s1 = reduceGameState(state, { type: 'BLIND_STEAL', playerId: 'p1', targetPlayerId: 'p2' }, rng);
    expect(s1.ok).toBe(true);
    expect(s1.state.players[0]!.hand.length).toBe(12);
    expect(s1.state.players[1]!.hand.length).toBe(11);
    expect(verifyStateInvariants(s1.state)).toBeNull();

    // Simular siguiente turno de p1 en TURN_WAIT_DRAW: repetir p2 debe fallar
    state = { ...s1.state, phase: 'TURN_WAIT_DRAW', activePlayerIndex: 0 };
    const repeatErr = reduceGameState(
      state,
      { type: 'BLIND_STEAL', playerId: 'p1', targetPlayerId: 'p2' },
      rng,
    );
    expect(repeatErr.ok).toBe(false);
    if (!repeatErr.ok) expect(repeatErr.error.code).toBe('BLIND_STEAL_CONSECUTIVE_TARGET');

    // Robo 2 a p3 -> permitido!
    const s2 = reduceGameState(state, { type: 'BLIND_STEAL', playerId: 'p1', targetPlayerId: 'p3' }, rng);
    expect(s2.ok).toBe(true);

    // Robo 3 de nuevo a p2 -> permitido (ya no es consecutivo)!
    state = { ...s2.state, phase: 'TURN_WAIT_DRAW', activePlayerIndex: 0 };
    const s3 = reduceGameState(state, { type: 'BLIND_STEAL', playerId: 'p1', targetPlayerId: 'p2' }, rng);
    expect(s3.ok).toBe(true);

    // Robo 4 -> bloqueado por límite de 3 por ronda!
    state = { ...s3.state, phase: 'TURN_WAIT_DRAW', activePlayerIndex: 0 };
    const limitErr = reduceGameState(
      state,
      { type: 'BLIND_STEAL', playerId: 'p1', targetPlayerId: 'p3' },
      rng,
    );
    expect(limitErr.ok).toBe(false);
    if (!limitErr.ok) expect(limitErr.error.code).toBe('BLIND_STEAL_LIMIT_REACHED');
  });

  it('Descarga salta el turno real del siguiente jugador al descartar', () => {
    const rng = createSeededRng(503);
    const created = createMatch(
      turboConfig(),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
        { id: 'p3', name: 'C', isBot: false },
      ],
      rng,
    );
    const state: GameState = {
      ...created.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 0,
      players: created.state.players.map((p, idx) =>
        idx === 0 ? { ...p, actionCards: [{ id: 'act-1', type: 'DESCARGA' }] } : p,
      ),
    };

    const afterDescarga = reduceGameState(
      state,
      { type: 'PLAY_ACTION_CARD', playerId: 'p1', actionCardId: 'act-1' },
      rng,
    );
    expect(afterDescarga.ok).toBe(true);
    expect(afterDescarga.state.players[1]!.skipNextTurn).toBe(true);

    const cardToDiscard = afterDescarga.state.players[0]!.hand[0]!.id;
    const afterDiscard = reduceGameState(
      afterDescarga.state,
      { type: 'DISCARD', playerId: 'p1', cardId: cardToDiscard },
      rng,
    );
    expect(afterDiscard.ok).toBe(true);
    expect(afterDiscard.events.some((e) => e.type === 'TURN_SKIPPED' && e.skippedPlayerId === 'p2')).toBe(true);
    expect(afterDiscard.state.activePlayerIndex).toBe(2); // saltó a p2 y le toca a p3!
    expect(afterDiscard.state.players[1]!.skipNextTurn).toBe(false);
  });

  it('Visión solo es visible para quien la jugó y se limpia al robar del mazo', () => {
    const rng = createSeededRng(504);
    const created = createMatch(
      turboConfig(),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
      ],
      rng,
    );
    const state: GameState = {
      ...created.state,
      phase: 'TURN_WAIT_DRAW',
      activePlayerIndex: 0,
      players: created.state.players.map((p, idx) =>
        idx === 0 ? { ...p, actionCards: [{ id: 'act-v', type: 'VISION' }] } : p,
      ),
    };

    const res = reduceGameState(
      state,
      { type: 'PLAY_ACTION_CARD', playerId: 'p1', actionCardId: 'act-v' },
      rng,
    );
    expect(res.ok).toBe(true);

    const viewP1 = projectPlayerView(res.state, 'p1');
    const viewP2 = projectPlayerView(res.state, 'p2');
    expect(viewP1.visionPeekCards).toHaveLength(3);
    expect(viewP2.visionPeekCards).toBeNull();

    // Al robar del mazo, visionPeek se limpia
    const afterDraw = reduceGameState(res.state, { type: 'DRAW_FROM_DECK', playerId: 'p1' }, rng);
    expect(afterDraw.ok).toBe(true);
    expect(projectPlayerView(afterDraw.state, 'p1').visionPeekCards).toBeNull();
  });

  it('bajarse en Modo Turbo otorga +1 carta de acción respetando el tope máximo de 2', () => {
    const rng = createSeededRng(505);
    const created = createMatch(
      turboConfig(),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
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
          actionCards: [{ id: 'act-init', type: 'ESCUDO' }],
          hand: [
            card('0-H-4'), card('0-S-4'), card('0-D-4'),
            card('0-H-9'), card('0-S-9'), card('0-D-9'),
            card('0-C-2'),
          ],
        },
        created.state.players[1]!,
      ],
    };

    const melded = reduceGameState(
      state,
      {
        type: 'MELD_CONTRACT',
        playerId: 'p1',
        groups: [
          ['0-H-4', '0-S-4', '0-D-4'],
          ['0-H-9', '0-S-9', '0-D-9'],
        ],
      },
      rng,
    );
    expect(melded.ok).toBe(true);
    expect(melded.state.players[0]!.actionCards).toHaveLength(2);
    expect(melded.events.some((e) => e.type === 'ACTION_CARD_GRANTED')).toBe(true);
  });

  it('simula 25 partidas Turbo completas de 9 rondas (2 a 6 bots) con 0 errores e invariantes intactas', () => {
    const summary = simulateBatch(
      25,
      turboConfig({ roundNumbers: [...TURBO_PRESETS.COMPLETA] }),
      2000,
      4000,
    );
    expect(summary.failures).toEqual([]);
    expect(summary.passedMatches).toBe(25);
    expect(summary.totalRounds).toBe(225);
  });
});
