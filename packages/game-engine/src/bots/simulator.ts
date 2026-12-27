import type { GameState, MatchConfig } from '../model/types.js';
import { createMatch, reduceGameState } from '../reducer/classicReducer.js';
import { createSeededRng } from '../rng/mulberry32.js';
import { projectPlayerView } from '../view/projectPlayerView.js';
import { chooseClassicBotCommand } from './classicBot.js';

export interface SimulationOptions {
  readonly config: MatchConfig;
  readonly playerCount: number;
  readonly seed: number;
  readonly maxStepsPerRound?: number;
}

export interface MatchSimulationResult {
  readonly ok: boolean;
  readonly seed: number;
  readonly playerCount: number;
  readonly roundsCompleted: number;
  readonly totalSteps: number;
  readonly maxStepsInRound: number;
  readonly reshuffleCount: number;
  readonly winnerIds: readonly string[];
  readonly failureReason?: string;
}

export interface BatchSimulationSummary {
  readonly totalMatches: number;
  readonly passedMatches: number;
  readonly failedMatches: number;
  readonly totalRounds: number;
  readonly totalSteps: number;
  readonly totalReshuffles: number;
  readonly maxStepsInAnyRound: number;
  readonly failures: readonly MatchSimulationResult[];
}

/** Verifica conservación exacta de cartas y unicidad de IDs en todo el estado. */
export function verifyStateInvariants(state: GameState): string | null {
  const expectedTotal =
    104 + (state.contract.allowJokers ? state.config.jokersPerDeckPair : 0);

  const seenIds = new Set<string>();
  const register = (id: string): string | null => {
    if (seenIds.has(id)) {
      return `Carta duplicada detectada en estado: ${id}`;
    }
    seenIds.add(id);
    return null;
  };

  for (const player of state.players) {
    for (const card of player.hand) {
      const dup = register(card.id);
      if (dup) return dup;
    }
  }
  for (const meld of state.tableMelds) {
    for (const card of meld.cards) {
      const dup = register(card.id);
      if (dup) return dup;
    }
  }
  for (const card of state.drawPile) {
    const dup = register(card.id);
    if (dup) return dup;
  }
  for (const card of state.discardPile) {
    const dup = register(card.id);
    if (dup) return dup;
  }

  if (seenIds.size !== expectedTotal) {
    return `Conservación de cartas rota: se esperaban ${expectedTotal}, hay ${seenIds.size}`;
  }

  return null;
}

export function simulateMatch(options: SimulationOptions): MatchSimulationResult {
  const maxStepsPerRound = options.maxStepsPerRound ?? 2500;
  const rng = createSeededRng(options.seed);
  const players = Array.from({ length: options.playerCount }, (_, i) => ({
    id: `bot-${i + 1}`,
    name: `Bot ${i + 1}`,
    isBot: true,
  }));

  let { state } = createMatch(options.config, players, rng);
  let totalSteps = 0;
  let stepsInCurrentRound = 0;
  let maxStepsInRound = 0;
  let reshuffleCount = 0;

  const initialInvariant = verifyStateInvariants(state);
  if (initialInvariant) {
    return {
      ok: false,
      seed: options.seed,
      playerCount: options.playerCount,
      roundsCompleted: 0,
      totalSteps: 0,
      maxStepsInRound: 0,
      reshuffleCount: 0,
      winnerIds: [],
      failureReason: initialInvariant,
    };
  }

  while (state.phase !== 'MATCH_FINISHED') {
    if (stepsInCurrentRound > maxStepsPerRound) {
      return {
        ok: false,
        seed: options.seed,
        playerCount: options.playerCount,
        roundsCompleted: state.roundHistory.length,
        totalSteps,
        maxStepsInRound,
        reshuffleCount,
        winnerIds: [],
        failureReason: `Ronda ${state.contract.id} excedió ${maxStepsPerRound} pasos (posible bucle o estancamiento).`,
      };
    }

    let command;
    if (state.phase === 'REVIEW_PHASE') {
      command = { type: 'END_REVIEW_PHASE' as const };
    } else if (state.phase === 'ROUND_SCORING') {
      command = { type: 'NEXT_ROUND' as const };
      if (stepsInCurrentRound > maxStepsInRound) {
        maxStepsInRound = stepsInCurrentRound;
      }
      stepsInCurrentRound = 0;
    } else {
      const activePlayer = state.players[state.activePlayerIndex]!;
      const view = projectPlayerView(state, activePlayer.id);
      const botCmd = chooseClassicBotCommand(view);
      if (!botCmd) {
        return {
          ok: false,
          seed: options.seed,
          playerCount: options.playerCount,
          roundsCompleted: state.roundHistory.length,
          totalSteps,
          maxStepsInRound,
          reshuffleCount,
          winnerIds: [],
          failureReason: `Bot ${activePlayer.id} no devolvió comando en fase ${state.phase}.`,
        };
      }
      command = botCmd;
    }

    const res = reduceGameState(state, command, rng);
    if (!res.ok) {
      return {
        ok: false,
        seed: options.seed,
        playerCount: options.playerCount,
        roundsCompleted: state.roundHistory.length,
        totalSteps,
        maxStepsInRound,
        reshuffleCount,
        winnerIds: [],
        failureReason: `Comando inválido (${command.type}): [${res.error.code}] ${res.error.message}`,
      };
    }

    state = res.state;
    totalSteps++;
    stepsInCurrentRound++;

    for (const ev of res.events) {
      if (ev.type === 'DECK_RESHUFFLED') reshuffleCount++;
    }

    const invErr = verifyStateInvariants(state);
    if (invErr) {
      return {
        ok: false,
        seed: options.seed,
        playerCount: options.playerCount,
        roundsCompleted: state.roundHistory.length,
        totalSteps,
        maxStepsInRound,
        reshuffleCount,
        winnerIds: [],
        failureReason: invErr,
      };
    }
  }

  return {
    ok: true,
    seed: options.seed,
    playerCount: options.playerCount,
    roundsCompleted: state.roundHistory.length,
    totalSteps,
    maxStepsInRound,
    reshuffleCount,
    winnerIds: state.winnerIds,
  };
}

export function simulateBatch(
  matchCount: number,
  config: MatchConfig,
  baseSeed = 1,
  maxStepsPerRound = 2500,
): BatchSimulationSummary {
  let passedMatches = 0;
  let totalRounds = 0;
  let totalSteps = 0;
  let totalReshuffles = 0;
  let maxStepsInAnyRound = 0;
  const failures: MatchSimulationResult[] = [];

  for (let i = 0; i < matchCount; i++) {
    // Variar entre 2 y 6 bots para estresar todas las configuraciones de mesa
    const playerCount = 2 + (i % 5);
    const result = simulateMatch({
      config,
      playerCount,
      seed: baseSeed + i,
      maxStepsPerRound,
    });
    totalRounds += result.roundsCompleted;
    totalSteps += result.totalSteps;
    totalReshuffles += result.reshuffleCount;
    if (result.maxStepsInRound > maxStepsInAnyRound) {
      maxStepsInAnyRound = result.maxStepsInRound;
    }
    if (result.ok) {
      passedMatches++;
    } else {
      failures.push(result);
    }
  }

  return {
    totalMatches: matchCount,
    passedMatches,
    failedMatches: failures.length,
    totalRounds,
    totalSteps,
    totalReshuffles,
    maxStepsInAnyRound,
    failures,
  };
}
