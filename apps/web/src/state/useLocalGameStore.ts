import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CLASSIC_PRESETS,
  chooseClassicBotCommand,
  createMatch,
  createSeededRng,
  findContractMelds,
  projectPlayerView,
  reduceGameState,
  type DomainEvent,
  type GameCommand,
  type GameMode,
  type GameState,
  type LayOffSide,
  type MatchConfig,
  type PlayerGameView,
  type ScoringMode,
  type SeededRng,
  type TurboConfig,
} from '@carioca/game-engine';
import { audioManager } from '../audio/audioManager.js';
import { BOT_NAMES, type HandSortMode } from '../utils/cardFormat.js';
import { TURBO_ACTION_META } from '../utils/turboMeta.js';

export type FeltTheme = 'emerald' | 'night';
export type CardBackTheme = 'classic' | 'geometric';

export interface UserPrefs {
  readonly playerName: string;
  readonly feltTheme: FeltTheme;
  readonly cardBack: CardBackTheme;
  readonly sortMode: HandSortMode;
  readonly showBigCallouts: boolean;
  readonly sfxEnabled: boolean;
  readonly sfxVolume: number;
  readonly musicEnabled: boolean;
  readonly musicVolume: number;
  readonly vibrationEnabled: boolean;
}

export interface CalloutBanner {
  readonly id: number;
  readonly text: string;
  readonly subtitle?: string;
  readonly tone: 'gold' | 'cyan' | 'danger' | 'success';
}

export interface NewMatchOptions {
  readonly mode: GameMode;
  readonly scoringMode: ScoringMode;
  readonly playerName: string;
  readonly botCount: number;
  readonly roundNumbers: readonly number[];
  readonly turnTimeSeconds: number | null;
  readonly jokersPerDeckPair: number;
  readonly turbo?: TurboConfig;
}

interface SavedMatchPayload {
  readonly version: 1;
  readonly state: GameState;
  readonly humanPlayerId: string;
  readonly rngSeed: number;
  readonly rngCalls: number;
  readonly stagingSlots: string[][];
  readonly savedAt: number;
}

const PREFS_KEY = 'carioca:prefs:v1';
const SAVED_MATCH_KEY = 'carioca:saved-match:v1';
const HUMAN_ID = 'player-1';
const REVIEW_DURATION_SECONDS = 30;

export const DEFAULT_PREFS: UserPrefs = {
  playerName: 'Eduardo',
  feltTheme: 'emerald',
  cardBack: 'classic',
  sortMode: 'RANK',
  showBigCallouts: true,
  sfxEnabled: true,
  sfxVolume: 80,
  musicEnabled: true,
  musicVolume: 50,
  vibrationEnabled: true,
};

function clampVolume(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function loadPrefs(): UserPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return {
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName
          : DEFAULT_PREFS.playerName,
      feltTheme: parsed.feltTheme === 'night' ? 'night' : 'emerald',
      cardBack: parsed.cardBack === 'geometric' ? 'geometric' : 'classic',
      sortMode: parsed.sortMode === 'SUIT' ? 'SUIT' : 'RANK',
      showBigCallouts: parsed.showBigCallouts ?? true,
      sfxEnabled: parsed.sfxEnabled ?? true,
      sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_PREFS.sfxVolume),
      musicEnabled: parsed.musicEnabled ?? true,
      musicVolume: clampVolume(parsed.musicVolume, DEFAULT_PREFS.musicVolume),
      vibrationEnabled: parsed.vibrationEnabled ?? true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadSavedMatch(): SavedMatchPayload | null {
  try {
    const raw = window.localStorage.getItem(SAVED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMatchPayload>;
    if (parsed.version !== 1 || !parsed.state || !parsed.humanPlayerId) return null;
    if (parsed.state.phase === 'MATCH_FINISHED') return null;
    return {
      version: 1,
      state: parsed.state,
      humanPlayerId: parsed.humanPlayerId,
      rngSeed: typeof parsed.rngSeed === 'number' ? parsed.rngSeed : 1,
      rngCalls: typeof parsed.rngCalls === 'number' ? parsed.rngCalls : 0,
      stagingSlots: Array.isArray(parsed.stagingSlots) ? parsed.stagingSlots : [],
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function createTrackingRng(seed: number, advanceCalls: number): {
  rng: SeededRng;
  getCallCount: () => number;
} {
  const inner = createSeededRng(seed);
  let calls = 0;
  for (let i = 0; i < advanceCalls; i++) {
    inner.nextUint32();
    calls++;
  }
  return {
    rng: {
      nextUint32: () => {
        calls++;
        return inner.nextUint32();
      },
      nextInt: (maxExclusive: number) => {
        calls++;
        return inner.nextInt(maxExclusive);
      },
    },
    getCallCount: () => calls,
  };
}

function emptySlotsForState(state: GameState): string[][] {
  return state.contract.requirements.map(() => []);
}

function pruneSlotsToHand(slots: string[][], state: GameState, playerId: string): string[][] {
  const reqCount = state.contract.requirements.length;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hasMelded) {
    return Array.from({ length: reqCount }, () => []);
  }
  const handIds = new Set(player.hand.map((c) => c.id));
  const seen = new Set<string>();
  return Array.from({ length: reqCount }, (_, idx) => {
    const slot = slots[idx] ?? [];
    return slot.filter((id) => {
      if (!handIds.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  });
}

export function useLocalGameStore() {
  const [prefs, setPrefsState] = useState<UserPrefs>(() => loadPrefs());
  const [savedSnapshot, setSavedSnapshot] = useState<SavedMatchPayload | null>(() => loadSavedMatch());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [stagingSlots, setStagingSlots] = useState<string[][]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [callout, setCallout] = useState<CalloutBanner | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [botBubbles, setBotBubbles] = useState<Record<string, string>>({});
  const [reviewSecondsLeft, setReviewSecondsLeft] = useState<number>(REVIEW_DURATION_SECONDS);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number | null>(null);
  const [eventLog, setEventLog] = useState<readonly string[]>([]);

  const rngSeedRef = useRef<number>(1);
  const rngTrackerRef = useRef<ReturnType<typeof createTrackingRng>>(createTrackingRng(1, 0));
  const calloutIdRef = useRef<number>(1);
  const toastTimerRef = useRef<number | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const updatePrefs = useCallback((patch: Partial<UserPrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignorar errores de cuota de almacenamiento
      }
      return next;
    });
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  const triggerCallout = useCallback(
    (text: string, tone: CalloutBanner['tone'], subtitle?: string, force = false) => {
      if (!force && !prefs.showBigCallouts) return;
      const id = calloutIdRef.current++;
      setCallout({ id, text, subtitle, tone });
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = window.setTimeout(() => {
        setCallout((curr) => (curr?.id === id ? null : curr));
      }, 1450);
    },
    [prefs.showBigCallouts],
  );

  const showBotBubble = useCallback((playerId: string, text: string) => {
    setBotBubbles((prev) => ({ ...prev, [playerId]: text }));
    window.setTimeout(() => {
      setBotBubbles((prev) => {
        if (prev[playerId] !== text) return prev;
        const copy = { ...prev };
        delete copy[playerId];
        return copy;
      });
    }, 2200);
  }, []);

  const appendLog = useCallback((entry: string) => {
    setEventLog((prev) => [...prev.slice(-14), entry]);
  }, []);

  const persistMatch = useCallback((state: GameState | null, slots: string[][]) => {
    try {
      if (!state || state.phase === 'MATCH_FINISHED') {
        window.localStorage.removeItem(SAVED_MATCH_KEY);
        setSavedSnapshot(null);
        return;
      }
      const payload: SavedMatchPayload = {
        version: 1,
        state,
        humanPlayerId: HUMAN_ID,
        rngSeed: rngSeedRef.current,
        rngCalls: rngTrackerRef.current.getCallCount(),
        stagingSlots: slots,
        savedAt: Date.now(),
      };
      window.localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(payload));
      setSavedSnapshot(payload);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, []);

  const processDomainEvents = useCallback(
    (nextState: GameState, events: readonly DomainEvent[]) => {
      audioManager.handleDomainEvents(events, HUMAN_ID);
      const nameOf = (id: string) =>
        nextState.players.find((p) => p.id === id)?.name ?? 'Jugador';
      const isBot = (id: string) =>
        nextState.players.find((p) => p.id === id)?.isBot ?? false;

      for (const ev of events) {
        switch (ev.type) {
          case 'ROUND_DEALT':
            setReviewSecondsLeft(REVIEW_DURATION_SECONDS);
            appendLog(`Ronda ${ev.roundIndex + 1}: ${nextState.contract.label}`);
            break;
          case 'REVIEW_PHASE_ENDED':
            triggerCallout('¡A jugar!', 'gold', nextState.contract.label);
            if (ev.activePlayerId === HUMAN_ID) {
              setTurnSecondsLeft(nextState.config.turnTimeSeconds);
            }
            break;
          case 'CARD_DRAWN':
            if (isBot(ev.playerId) && ev.source === 'DISCARD') {
              showBotBubble(ev.playerId, '¡Esa del pozo me sirve!');
            }
            break;
          case 'PLAYER_MELDED':
            appendLog(`${nameOf(ev.playerId)} se bajó`);
            if (ev.playerId === HUMAN_ID) {
              triggerCallout('¡Te bajaste!', 'success');
            } else {
              showBotBubble(ev.playerId, '¡Me bajé! 🙌');
            }
            break;
          case 'CARD_LAID_OFF':
            appendLog(`${nameOf(ev.playerId)} agregó carta a la mesa`);
            if (isBot(ev.playerId)) {
              showBotBubble(ev.playerId, '¡Agrego esta!');
            }
            break;
          case 'ONE_CARD_LEFT':
            appendLog(`¡${nameOf(ev.playerId)} quedó con 1 carta!`);
            if (isBot(ev.playerId)) {
              showBotBubble(ev.playerId, '¡Me queda una! 🔥');
            }
            break;
          case 'DECK_RESHUFFLED':
            appendLog('Se rebarajó el pozo en el mazo');
            showToast('Mazo vacío: se rebarajó el pozo');
            break;
          case 'TURN_CHANGED':
            if (ev.nextPlayerId === HUMAN_ID) {
              triggerCallout('¡Es tu turno!', 'gold');
              setTurnSecondsLeft(nextState.config.turnTimeSeconds);
            } else {
              setTurnSecondsLeft(null);
            }
            break;
          case 'CHAN_DECLARED':
            appendLog(`¡CHAN! ${nameOf(ev.winnerId)} ganó la ronda`);
            triggerCallout('¡CHAN!', 'cyan', `Ganó ${nameOf(ev.winnerId)}`, true);
            setTurnSecondsLeft(null);
            break;
          case 'BLIND_STEAL_EXECUTED':
            appendLog(`${nameOf(ev.thiefId)} robó a ciegas a ${nameOf(ev.targetId)}`);
            if (ev.thiefId === HUMAN_ID) {
              showToast(`Robaste una carta a ${nameOf(ev.targetId)}`);
            } else {
              showBotBubble(ev.thiefId, `¡Robo a ${nameOf(ev.targetId)}!`);
            }
            break;
          case 'ACTION_CARD_PLAYED': {
            const label = TURBO_ACTION_META[ev.actionType].label;
            const targetSuffix = ev.targetPlayerId ? ` a ${nameOf(ev.targetPlayerId)}` : '';
            appendLog(`${nameOf(ev.playerId)} jugó ${label}${targetSuffix}`);
            if (
              ev.actionType === 'DESCARGA' ||
              ev.actionType === 'BOMBA' ||
              ev.actionType === 'REVERSA' ||
              ev.actionType === 'REMEZON'
            ) {
              triggerCallout(
                `¡${label}!`,
                ev.actionType === 'BOMBA' ? 'danger' : 'gold',
                `${nameOf(ev.playerId)}${targetSuffix}`,
              );
            } else if (isBot(ev.playerId)) {
              showBotBubble(ev.playerId, `¡${label}! ⚡`);
            }
            break;
          }
          case 'ACTION_BLOCKED_BY_SHIELD':
            appendLog(
              `${nameOf(ev.defenderId)} bloqueó ${TURBO_ACTION_META[ev.actionType].label} con Escudo`,
            );
            triggerCallout(
              '¡Escudo!',
              'cyan',
              `${nameOf(ev.defenderId)} bloqueó ${TURBO_ACTION_META[ev.actionType].label}`,
            );
            break;
          case 'ACTION_CARD_GRANTED':
            if (ev.playerId === HUMAN_ID) {
              showToast(`+1 carta de acción: ${TURBO_ACTION_META[ev.actionCard.type].label}`);
            }
            break;
          case 'TURN_SKIPPED':
            appendLog(`${nameOf(ev.skippedPlayerId)} perdió su turno (Descarga)`);
            if (isBot(ev.skippedPlayerId)) {
              showBotBubble(ev.skippedPlayerId, '¡Perdí el turno! ⊘');
            }
            break;
          case 'MATCH_FINISHED':
            setTurnSecondsLeft(null);
            break;
          default:
            break;
        }
      }
    },
    [appendLog, showBotBubble, showToast, triggerCallout],
  );

  const dispatchCommand = useCallback(
    (command: GameCommand, nextSlotsOverride?: string[][]) => {
      let succeeded = false;
      setGameState((current) => {
        if (!current) return current;
        const result = reduceGameState(current, command, rngTrackerRef.current.rng);
        if (!result.ok) {
          audioManager.playSfx('error');
          showToast(result.error.message);
          return current;
        }
        succeeded = true;
        const roundChanged = result.state.currentRoundIndex !== current.currentRoundIndex;
        setStagingSlots((prevSlots) => {
          const base = roundChanged
            ? emptySlotsForState(result.state)
            : nextSlotsOverride ?? prevSlots;
          const pruned = pruneSlotsToHand(base, result.state, HUMAN_ID);
          persistMatch(result.state, pruned);
          return pruned;
        });
        if (
          command.type === 'DISCARD' ||
          command.type === 'MELD_CONTRACT' ||
          command.type === 'LAY_OFF' ||
          command.type === 'NEXT_ROUND'
        ) {
          setSelectedCardId(null);
        }
        processDomainEvents(result.state, result.events);
        return result.state;
      });
      return succeeded;
    },
    [persistMatch, processDomainEvents, showToast],
  );

  const startNewMatch = useCallback(
    (options: NewMatchOptions) => {
      const cleanName = options.playerName.trim() || 'Jugador';
      updatePrefs({ playerName: cleanName });

      const seed = (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0 || 1337;
      rngSeedRef.current = seed;
      rngTrackerRef.current = createTrackingRng(seed, 0);

      const config: MatchConfig = {
        mode: options.mode,
        scoringMode: options.scoringMode,
        roundNumbers:
          options.roundNumbers.length > 0 ? [...options.roundNumbers] : [...CLASSIC_PRESETS.RAPIDA],
        turnTimeSeconds: options.turnTimeSeconds,
        jokersPerDeckPair: options.jokersPerDeckPair,
        turbo: options.mode === 'TURBO' ? options.turbo : undefined,
      };

      const bots = Array.from({ length: options.botCount }, (_, i) => ({
        id: `bot-${i + 1}`,
        name: BOT_NAMES[i] ?? `Bot ${i + 1}`,
        isBot: true,
      }));

      const { state, events } = createMatch(
        config,
        [{ id: HUMAN_ID, name: cleanName, isBot: false }, ...bots],
        rngTrackerRef.current.rng,
      );

      const initialSlots = emptySlotsForState(state);
      setGameState(state);
      setStagingSlots(initialSlots);
      setSelectedCardId(null);
      setBotBubbles({});
      setEventLog([]);
      setReviewSecondsLeft(REVIEW_DURATION_SECONDS);
      setTurnSecondsLeft(null);
      persistMatch(state, initialSlots);
      processDomainEvents(state, events);
    },
    [persistMatch, processDomainEvents, updatePrefs],
  );

  const resumeSavedMatch = useCallback(() => {
    const saved = loadSavedMatch();
    if (!saved) return;
    rngSeedRef.current = saved.rngSeed;
    rngTrackerRef.current = createTrackingRng(saved.rngSeed, saved.rngCalls);
    const pruned = pruneSlotsToHand(saved.stagingSlots, saved.state, HUMAN_ID);
    setGameState(saved.state);
    setStagingSlots(pruned);
    setSelectedCardId(null);
    setBotBubbles({});
    setReviewSecondsLeft(REVIEW_DURATION_SECONDS);
    setTurnSecondsLeft(
      saved.state.players[saved.state.activePlayerIndex]?.id === HUMAN_ID &&
        (saved.state.phase === 'TURN_WAIT_DRAW' || saved.state.phase === 'TURN_PLAYING')
        ? saved.state.config.turnTimeSeconds
        : null,
    );
    showToast('Partida reanudada');
  }, [showToast]);

  const exitToLobby = useCallback(() => {
    // Mantiene la partida guardada en localStorage (si no terminó) para poder continuarla luego
    setGameState(null);
    setSelectedCardId(null);
    setCallout(null);
    setTurnSecondsLeft(null);
  }, []);

  const syncStagingProgress = useCallback(
    (nextSlots: string[][], state: GameState | null) => {
      if (!state) return;
      const total = state.contract.requirements.reduce((sum, r) => sum + r.exactLength, 0);
      const filled = nextSlots.reduce((sum, slot) => sum + slot.length, 0);
      dispatchCommand(
        {
          type: 'UPDATE_STAGING_PROGRESS',
          playerId: HUMAN_ID,
          filled,
          total,
        },
        nextSlots,
      );
    },
    [dispatchCommand],
  );

  const placeCardInSlot = useCallback(
    (cardId: string, slotIndex: number) => {
      if (!gameState) return;
      const req = gameState.contract.requirements[slotIndex];
      if (!req) return;

      const cleaned = stagingSlots.map((slot) => slot.filter((id) => id !== cardId));
      const target = cleaned[slotIndex] ?? [];
      if (target.length >= req.exactLength) {
        showToast(`Ese espacio ya tiene ${req.exactLength}/${req.exactLength} cartas`);
        return;
      }
      cleaned[slotIndex] = [...target, cardId];
      setStagingSlots(cleaned);
      setSelectedCardId(null);
      audioManager.playSfx('slotPlace');
      syncStagingProgress(cleaned, gameState);
    },
    [gameState, showToast, stagingSlots, syncStagingProgress],
  );

  const removeCardFromSlot = useCallback(
    (cardId: string, slotIndex: number) => {
      if (!gameState) return;
      const nextSlots = stagingSlots.map((slot, idx) =>
        idx === slotIndex ? slot.filter((id) => id !== cardId) : slot,
      );
      setStagingSlots(nextSlots);
      audioManager.playSfx('tap');
      syncStagingProgress(nextSlots, gameState);
    },
    [gameState, stagingSlots, syncStagingProgress],
  );

  const clearStagingSlots = useCallback(() => {
    if (!gameState) return;
    const empty = emptySlotsForState(gameState);
    setStagingSlots(empty);
    audioManager.playSfx('tap');
    syncStagingProgress(empty, gameState);
  }, [gameState, syncStagingProgress]);

  const runAyuda = useCallback(() => {
    if (!gameState) return;
    const view = projectPlayerView(gameState, HUMAN_ID);
    if (view.myHasMelded) return;

    const solution = findContractMelds(
      view.myHand,
      view.contract,
      view.config.scoringMode,
    );
    if (!solution) {
      audioManager.playSfx('error');
      showToast('Todavía no tienes con qué bajarte');
      return;
    }

    const filledSlots = solution.map((group) => group.map((c) => c.id));
    setStagingSlots(filledSlots);
    setSelectedCardId(null);
    audioManager.playSfx('slotPlace');
    syncStagingProgress(filledSlots, gameState);
    showToast(
      view.canMeldNow
        ? '¡Juegos armados! Toca "¡Bajarse!" para ponerlos en la mesa'
        : '¡Juegos armados en tus sub-manos!',
    );
  }, [gameState, showToast, syncStagingProgress]);

  const meldFromSlots = useCallback(() => {
    dispatchCommand({
      type: 'MELD_CONTRACT',
      playerId: HUMAN_ID,
      groups: stagingSlots,
    });
  }, [dispatchCommand, stagingSlots]);

  const layOffCard = useCallback(
    (cardId: string, meldId: string, preferredSide: LayOffSide = 'AUTO') => {
      dispatchCommand({
        type: 'LAY_OFF',
        playerId: HUMAN_ID,
        cardId,
        meldId,
        preferredSide,
      });
    },
    [dispatchCommand],
  );

  const selectCard = useCallback((cardId: string | null) => {
    setSelectedCardId(cardId);
    if (cardId !== null) {
      audioManager.playSfx('tap');
    }
  }, []);

  const resetPrefs = useCallback(() => {
    updatePrefs(DEFAULT_PREFS);
    showToast('Ajustes restablecidos');
  }, [showToast, updatePrefs]);

  // Sincronizar preferencias de audio y háptica con AudioManager
  useEffect(() => {
    audioManager.configure({
      sfxEnabled: prefs.sfxEnabled,
      sfxVolume: prefs.sfxVolume,
      musicEnabled: prefs.musicEnabled,
      musicVolume: prefs.musicVolume,
      vibrationEnabled: prefs.vibrationEnabled,
    });
  }, [
    prefs.musicEnabled,
    prefs.musicVolume,
    prefs.sfxEnabled,
    prefs.sfxVolume,
    prefs.vibrationEnabled,
  ]);

  // Activar música ambiental solo mientras hay partida activa en mesa
  useEffect(() => {
    const inMatch = gameState !== null && gameState.phase !== 'MATCH_FINISHED';
    audioManager.setMusicActive(inMatch);
    return () => {
      audioManager.setMusicActive(false);
    };
  }, [gameState]);

  // Temporizador de fase de revisión (30s)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'REVIEW_PHASE') return;
    if (reviewSecondsLeft <= 0) {
      dispatchCommand({ type: 'END_REVIEW_PHASE' });
      return;
    }
    const id = window.setTimeout(() => {
      setReviewSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [dispatchCommand, gameState, reviewSecondsLeft]);

  // Temporizador de turno humano (con tick sonoro en últimos 5s)
  useEffect(() => {
    if (!gameState || turnSecondsLeft === null) return;
    const isHumanTurn =
      gameState.players[gameState.activePlayerIndex]?.id === HUMAN_ID &&
      (gameState.phase === 'TURN_WAIT_DRAW' || gameState.phase === 'TURN_PLAYING');
    if (!isHumanTurn) return;

    if (turnSecondsLeft > 0 && turnSecondsLeft <= 5) {
      audioManager.playSfx('tick');
    }

    if (turnSecondsLeft <= 0) {
      const view = projectPlayerView(gameState, HUMAN_ID);
      const fallback = chooseClassicBotCommand(view);
      if (fallback) {
        showToast('Tiempo agotado · jugada automática');
        dispatchCommand(fallback);
      }
      return;
    }
    const id = window.setTimeout(() => {
      setTurnSecondsLeft((s) => (s === null ? null : s - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [dispatchCommand, gameState, showToast, turnSecondsLeft]);

  // Motor de turnos de bots con ritmo natural (750ms)
  useEffect(() => {
    if (!gameState) return;
    if (gameState.phase !== 'TURN_WAIT_DRAW' && gameState.phase !== 'TURN_PLAYING') return;
    const active = gameState.players[gameState.activePlayerIndex];
    if (!active || !active.isBot) return;

    const delayMs = gameState.phase === 'TURN_WAIT_DRAW' ? 680 : 820;
    const id = window.setTimeout(() => {
      const view = projectPlayerView(gameState, active.id);
      const cmd = chooseClassicBotCommand(view);
      if (cmd) {
        dispatchCommand(cmd);
      }
    }, delayMs);

    return () => window.clearTimeout(id);
  }, [dispatchCommand, gameState]);

  const playerView: PlayerGameView | null = useMemo(() => {
    if (!gameState) return null;
    return projectPlayerView(gameState, HUMAN_ID);
  }, [gameState]);

  return {
    prefs,
    updatePrefs,
    resetPrefs,
    hasSavedMatch: savedSnapshot !== null,
    savedMatchInfo: savedSnapshot
      ? {
          contractLabel: savedSnapshot.state.contract.label,
          roundIndex: savedSnapshot.state.currentRoundIndex + 1,
          totalRounds: savedSnapshot.state.config.roundNumbers.length,
        }
      : null,
    view: playerView,
    stagingSlots,
    selectedCardId,
    setSelectedCardId: selectCard,
    callout,
    toast,
    botBubbles,
    reviewSecondsLeft,
    turnSecondsLeft,
    eventLog,
    startNewMatch,
    resumeSavedMatch,
    exitToLobby,
    dispatchCommand,
    placeCardInSlot,
    removeCardFromSlot,
    clearStagingSlots,
    runAyuda,
    meldFromSlots,
    layOffCard,
  };
}
