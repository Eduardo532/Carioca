import { describe, expect, it } from 'vitest';
import {
  createMatch,
  createSeededRng,
  findCompatibleMeldsForCard,
  projectPlayerView,
  reduceGameState,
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

function defaultConfig(roundNumbers: number[] = [1, 2, 9]): MatchConfig {
  return {
    mode: 'CLASSIC',
    scoringMode: 'CLASSIC',
    roundNumbers,
    turnTimeSeconds: 45,
    jokersPerDeckPair: 4,
  };
}

function countTotalCards(state: GameState): number {
  const inHands = state.players.reduce((sum, p) => sum + p.hand.length, 0);
  const inMelds = state.tableMelds.reduce((sum, m) => sum + m.cards.length, 0);
  return inHands + inMelds + state.drawPile.length + state.discardPile.length;
}

describe('Clásico Reducer — Ciclo completo y reglas', () => {
  it('reparte 12 cartas con 4 comodines (108 total) y entra en REVIEW_PHASE', () => {
    const rng = createSeededRng(42);
    const { state, events } = createMatch(
      defaultConfig([1, 9]),
      [
        { id: 'p1', name: 'Eduardo', isBot: false },
        { id: 'b1', name: 'Bot 1', isBot: true },
        { id: 'b2', name: 'Bot 2', isBot: true },
      ],
      rng,
    );

    expect(state.phase).toBe('REVIEW_PHASE');
    expect(state.players.map((p) => p.hand.length)).toEqual([12, 12, 12]);
    expect(state.discardPile).toHaveLength(1);
    expect(countTotalCards(state)).toBe(108);
    expect(events[0]?.type).toBe('ROUND_DEALT');

    // Al marcar listo el único humano, los bots ya están listos -> empieza el juego
    const res = reduceGameState(state, { type: 'MARK_READY', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('TURN_WAIT_DRAW');
    expect(res.state.activePlayerIndex).toBe(1); // dealer = 0 -> parte asiento 1
  });

  it('bloquea bajarse durante la primera vuelta y lo permite desde la segunda vuelta', () => {
    const rng = createSeededRng(7);
    const created = createMatch(
      defaultConfig([1]),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
      ],
      rng,
    );
    let state = reduceGameState(created.state, { type: 'END_REVIEW_PHASE' }, rng).state;

    // Inyectar mano con 2 tríos válidos al jugador activo (p2) en turno 0 (primera vuelta)
    const meldableHand = [
      card('0-H-3'), card('0-S-3'), card('0-D-3'),
      card('0-H-9'), card('0-S-9'), card('0-D-9'),
      card('0-C-2'),
    ];
    state = {
      ...state,
      players: state.players.map((p) => (p.id === 'p2' ? { ...p, hand: meldableHand } : p)),
    };

    const draw1 = reduceGameState(state, { type: 'DRAW_FROM_DECK', playerId: 'p2' }, rng);
    expect(draw1.ok).toBe(true);
    state = draw1.state;

    // Intento de bajarse en primera vuelta debe fallar
    const forbidden = reduceGameState(
      state,
      {
        type: 'MELD_CONTRACT',
        playerId: 'p2',
        groups: [
          ['0-H-3', '0-S-3', '0-D-3'],
          ['0-H-9', '0-S-9', '0-D-9'],
        ],
      },
      rng,
    );
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) {
      expect(forbidden.error.code).toBe('FIRST_LAP_MELD_FORBIDDEN');
    }

    // Completar primera vuelta (turnos 0 y 1)
    state = reduceGameState(state, { type: 'DISCARD', playerId: 'p2', cardId: '0-C-2' }, rng).state;
    const p1Draw = reduceGameState(state, { type: 'DRAW_FROM_DECK', playerId: 'p1' }, rng).state;
    const p1CardToDiscard = p1Draw.players[0]!.hand[0]!.id;
    state = reduceGameState(p1Draw, { type: 'DISCARD', playerId: 'p1', cardId: p1CardToDiscard }, rng).state;

    // Ahora roundTurnsCompleted === 2 === players.length (segunda vuelta): p2 ya puede bajarse
    state = reduceGameState(state, { type: 'DRAW_FROM_DECK', playerId: 'p2' }, rng).state;
    const melded = reduceGameState(
      state,
      {
        type: 'MELD_CONTRACT',
        playerId: 'p2',
        groups: [
          ['0-H-3', '0-S-3', '0-D-3'],
          ['0-H-9', '0-S-9', '0-D-9'],
        ],
      },
      rng,
    );
    expect(melded.ok).toBe(true);
    expect(melded.state.tableMelds).toHaveLength(2);
    expect(melded.events.some((e) => e.type === 'PLAYER_MELDED')).toBe(true);
  });

  it('prohíbe agregar cartas el mismo turno en que te bajaste y lo permite en el turno siguiente (incluso en juegos rivales)', () => {
    const rng = createSeededRng(99);
    const created = createMatch(
      defaultConfig([1]),
      [
        { id: 'p1', name: 'A', isBot: false },
        { id: 'p2', name: 'B', isBot: false },
      ],
      rng,
    );
    let state: GameState = {
      ...created.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 0,
      roundTurnsCompleted: 2, // segunda vuelta
      players: [
        {
          ...created.state.players[0]!,
          hand: [
            card('0-H-4'), card('0-S-4'), card('0-D-4'),
            card('0-H-8'), card('0-S-8'), card('0-D-8'),
            card('0-C-4'), card('0-C-2'),
          ],
        },
        {
          ...created.state.players[1]!,
          hand: [card('0-C-8'), card('0-D-2')],
          hasMelded: true,
          meldedOnTurnNumber: 1,
        },
      ],
    };

    // p1 se baja con 2 tríos (4s y 8s)
    const meldRes = reduceGameState(
      state,
      {
        type: 'MELD_CONTRACT',
        playerId: 'p1',
        groups: [
          ['0-H-4', '0-S-4', '0-D-4'],
          ['0-H-8', '0-S-8', '0-D-8'],
        ],
      },
      rng,
    );
    expect(meldRes.ok).toBe(true);
    state = meldRes.state;
    const fourMeldId = state.tableMelds[0]!.id;
    const eightMeldId = state.tableMelds[1]!.id;

    // p1 intenta agregar 0-C-4 en el MISMO turno -> prohibido
    const sameTurn = reduceGameState(
      state,
      { type: 'LAY_OFF', playerId: 'p1', cardId: '0-C-4', meldId: fourMeldId },
      rng,
    );
    expect(sameTurn.ok).toBe(false);
    if (!sameTurn.ok) {
      expect(sameTurn.error.code).toBe('LAY_OFF_SAME_TURN_FORBIDDEN');
    }

    // p1 descarta y le toca a p2 (que ya estaba bajado desde turno 1)
    state = reduceGameState(state, { type: 'DISCARD', playerId: 'p1', cardId: '0-C-2' }, rng).state;
    state = reduceGameState(state, { type: 'DRAW_FROM_DISCARD', playerId: 'p2' }, rng).state;

    // Resaltado asistido detecta que 0-C-8 encaja en el trío de 8s de p1
    const compatible = findCompatibleMeldsForCard(state.tableMelds, card('0-C-8'));
    expect(compatible.map((m) => m.id)).toEqual([eightMeldId]);

    // p2 agrega 0-C-8 al juego de p1 -> permitido!
    const layOffRival = reduceGameState(
      state,
      { type: 'LAY_OFF', playerId: 'p2', cardId: '0-C-8', meldId: eightMeldId },
      rng,
    );
    expect(layOffRival.ok).toBe(true);
    expect(layOffRival.state.tableMelds[1]!.cards).toHaveLength(4);
  });

  it('rebaraja automáticamente el pozo cuando se acaba el mazo', () => {
    const rng = createSeededRng(101);
    const created = createMatch(
      defaultConfig([1]),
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
      drawPile: [],
      discardPile: [card('0-H-2'), card('0-H-3'), card('0-H-4'), card('0-H-9')],
    };

    const res = reduceGameState(state, { type: 'DRAW_FROM_DECK', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    expect(res.events.some((e) => e.type === 'DECK_RESHUFFLED')).toBe(true);
    expect(res.state.discardPile).toEqual([card('0-H-9')]); // conserva la carta superior del pozo
    expect(res.state.drawPile).toHaveLength(2); // 3 rebarajadas - 1 robada
  });

  it('declara ¡CHAN!, calcula puntajes, rota el repartidor y termina la partida', () => {
    const rng = createSeededRng(202);
    const created = createMatch(
      defaultConfig([1, 9]),
      [
        { id: 'p1', name: 'Eduardo', isBot: false },
        { id: 'p2', name: 'Amigo', isBot: false },
      ],
      rng,
    );

    const almostWon: GameState = {
      ...created.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 0,
      dealerIndex: 0,
      roundTurnsCompleted: 4,
      players: [
        { ...created.state.players[0]!, hand: [card('0-H-5')], hasMelded: true, meldedOnTurnNumber: 2 },
        { ...created.state.players[1]!, hand: [card('0-H-1'), card('0-JK-1'), card('0-S-12')] }, // 20 + 30 + 10 = 60
      ],
    };

    // p1 bota su última carta -> gana la ronda 1 con 0 pts
    const winR1 = reduceGameState(almostWon, { type: 'DISCARD', playerId: 'p1', cardId: '0-H-5' }, rng);
    expect(winR1.ok).toBe(true);
    expect(winR1.state.phase).toBe('ROUND_SCORING');
    expect(winR1.events.some((e) => e.type === 'CHAN_DECLARED')).toBe(true);
    expect(winR1.state.players[0]!.totalScore).toBe(0);
    expect(winR1.state.players[1]!.totalScore).toBe(60);

    // Avanzar a ronda 2 (contrato 9 = Escala sucia: 13 cartas, 0 comodines, dealer rota a 1)
    const r2 = reduceGameState(winR1.state, { type: 'NEXT_ROUND' }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.contract.id).toBe('DIRTY_RUN');
    expect(r2.state.dealerIndex).toBe(1);
    expect(r2.state.players[0]!.hand).toHaveLength(13);
    expect(countTotalCards(r2.state)).toBe(104); // sin comodines

    // Forzar fin de ronda 2 y confirmar MATCH_FINISHED
    const endR2State: GameState = {
      ...r2.state,
      phase: 'TURN_PLAYING',
      activePlayerIndex: 1,
      players: [
        { ...r2.state.players[0]!, hand: [card('0-H-2')] }, // 2 pts
        { ...r2.state.players[1]!, hand: [card('0-S-3')] }, // bota y gana ronda 2 con 0
      ],
    };
    const winR2 = reduceGameState(endR2State, { type: 'DISCARD', playerId: 'p2', cardId: '0-S-3' }, rng);
    const finish = reduceGameState(winR2.state, { type: 'NEXT_ROUND' }, rng);
    expect(finish.ok).toBe(true);
    expect(finish.state.phase).toBe('MATCH_FINISHED');
    expect(finish.state.winnerIds).toEqual(['p1']); // p1 = 2 pts vs p2 = 60 pts
  });

  it('projectPlayerView nunca filtra cartas rivales ni el contenido del mazo', () => {
    const rng = createSeededRng(303);
    const { state } = createMatch(
      defaultConfig([1]),
      [
        { id: 'p1', name: 'Eduardo', isBot: false },
        { id: 'p2', name: 'Rival', isBot: false },
      ],
      rng,
    );

    const view = projectPlayerView(state, 'p1');
    const serialized = JSON.stringify(view);

    expect(view.myHand).toHaveLength(12);
    expect(view.drawPileCount).toBe(state.drawPile.length);
    for (const rivalCard of state.players[1]!.hand) {
      expect(serialized).not.toContain(`"${rivalCard.id}"`);
    }
    for (const hiddenDeckCard of state.drawPile) {
      expect(serialized).not.toContain(`"${hiddenDeckCard.id}"`);
    }
  });
});
