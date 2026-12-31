import { useEffect, useMemo, useState } from 'react';
import type { ActionCard, GameCommand, PlayerGameView } from '@carioca/game-engine';
import type { CalloutBanner, CardBackTheme } from '../state/useLocalGameStore.js';
import type { HandSortMode } from '../utils/cardFormat.js';
import { TURBO_ACTION_META } from '../utils/turboMeta.js';
import { CenterTable } from './CenterTable.js';
import { HandFan } from './HandFan.js';
import { PlayersStrip } from './PlayersStrip.js';
import { ScoreboardModal } from './ScoreboardModal.js';
import { StagingSlots } from './StagingSlots.js';
import { TurboActionModals } from './TurboActionModals.js';
import { TurboActionsBar } from './TurboActionsBar.js';

export interface GameTableProps {
  readonly view: PlayerGameView;
  readonly cardBack: CardBackTheme;
  readonly sortMode: HandSortMode;
  readonly stagingSlots: readonly (readonly string[])[];
  readonly selectedCardId: string | null;
  readonly callout: CalloutBanner | null;
  readonly toast: string | null;
  readonly botBubbles: Readonly<Record<string, string>>;
  readonly reviewSecondsLeft: number;
  readonly turnSecondsLeft: number | null;
  readonly eventLog: readonly string[];
  readonly onSelectCard: (cardId: string | null) => void;
  readonly onToggleSort: () => void;
  readonly onDispatch: (command: GameCommand) => void;
  readonly onPlaceCardInSlot: (cardId: string, slotIndex: number) => void;
  readonly onRemoveCardFromSlot: (cardId: string, slotIndex: number) => void;
  readonly onClearSlots: () => void;
  readonly onRunAyuda: () => void;
  readonly onMeld: () => void;
  readonly onLayOff: (cardId: string, meldId: string) => void;
  readonly onOpenRules: () => void;
  readonly onOpenSettings: () => void;
  readonly onExitToLobby: () => void;
}

export function GameTable({
  view,
  cardBack,
  sortMode,
  stagingSlots,
  selectedCardId,
  callout,
  toast,
  botBubbles,
  reviewSecondsLeft,
  turnSecondsLeft,
  eventLog,
  onSelectCard,
  onToggleSort,
  onDispatch,
  onPlaceCardInSlot,
  onRemoveCardFromSlot,
  onClearSlots,
  onRunAyuda,
  onMeld,
  onLayOff,
  onOpenRules,
  onOpenSettings,
  onExitToLobby,
}: GameTableProps) {
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [pendingActionCard, setPendingActionCard] = useState<ActionCard | null>(null);
  const [visionDismissed, setVisionDismissed] = useState(false);

  const isTurbo = view.config.mode === 'TURBO';

  // Resetear estado local de Visión cuando llegan nuevas cartas reveladas
  useEffect(() => {
    if (view.visionPeekCards) {
      setVisionDismissed(false);
    }
  }, [view.visionPeekCards]);

  const selectedCard = useMemo(
    () => view.myHand.find((c) => c.id === selectedCardId) ?? null,
    [selectedCardId, view.myHand],
  );

  const myPublic = view.players.find((p) => p.id === view.viewerId);
  const activePlayerName =
    view.players.find((p) => p.id === view.activePlayerId)?.name ?? 'Jugador';

  const statusText = useMemo(() => {
    if (view.phase === 'REVIEW_PHASE') {
      return `Revisa tus cartas y arma tus juegos (${reviewSecondsLeft}s)`;
    }
    if (view.phase === 'ROUND_SCORING') {
      return 'Ronda terminada · Revisando puntajes';
    }
    if (view.phase === 'MATCH_FINISHED') {
      return 'Partida terminada';
    }
    if (!view.isMyTurn) {
      return `Turno de ${activePlayerName}…`;
    }
    if (view.phase === 'TURN_WAIT_DRAW') {
      return isTurbo && view.myBlindStealsRemaining > 0 && (view.config.turbo?.blindStealEnabled ?? true)
        ? 'Tu turno · Saca del mazo, pozo o usa Robar'
        : 'Tu turno · Saca del mazo o del pozo';
    }
    if (view.canMeldNow) {
      return 'Tu turno · Bájate, usa acción o bota';
    }
    if (view.canLayOffNow) {
      return 'Tu turno · Agrega a la mesa o bota';
    }
    return 'Tu turno · Selecciona y bota una carta';
  }, [activePlayerName, isTurbo, reviewSecondsLeft, view]);

  const timerProgressPct = useMemo(() => {
    if (view.phase === 'REVIEW_PHASE') {
      return Math.max(0, Math.min(100, (reviewSecondsLeft / 30) * 100));
    }
    if (turnSecondsLeft !== null && view.config.turnTimeSeconds) {
      return Math.max(0, Math.min(100, (turnSecondsLeft / view.config.turnTimeSeconds) * 100));
    }
    return null;
  }, [reviewSecondsLeft, turnSecondsLeft, view.config.turnTimeSeconds, view.phase]);

  const handleTriggerActionCard = (card: ActionCard) => {
    const meta = TURBO_ACTION_META[card.type];
    if (meta.needsTarget || meta.needsDiscard3) {
      setPendingActionCard(card);
      return;
    }
    onDispatch({
      type: 'PLAY_ACTION_CARD',
      playerId: view.viewerId,
      actionCardId: card.id,
    });
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-hidden lg:max-w-[720px]">
      {/* Cabecera compacta de 2 filas (mobile-first) */}
      <header className="border-b border-white/10 bg-[#081C18]/90 px-3 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5B82E]">
                R{view.currentRoundIndex + 1}/{view.totalRounds}
              </span>
              {isTurbo && (
                <span className="shrink-0 rounded-md bg-[#F97316] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                  Turbo ⚡
                </span>
              )}
              <h1 className="font-display truncate text-sm font-black text-[#F7F4EC]">
                {view.contract.label}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              id="game-open-rules-btn"
              type="button"
              onClick={onOpenRules}
              title="Reglas"
              aria-label="Ver reglas"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/8 text-xs font-extrabold text-[#F7F4EC] hover:bg-white/15"
            >
              ?
            </button>
            <button
              id="game-open-settings-btn"
              type="button"
              onClick={onOpenSettings}
              title="Ajustes"
              aria-label="Abrir ajustes"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/8 text-xs font-bold text-[#F7F4EC] hover:bg-white/15"
            >
              ⚙
            </button>
            <button
              id="open-scoreboard-btn"
              type="button"
              onClick={() => setScoreboardOpen(true)}
              className="rounded-full border border-white/15 bg-white/8 px-2 py-1 text-[11px] font-bold text-[#F5B82E] hover:bg-white/15"
            >
              🏆 {myPublic?.totalScore ?? 0}
            </button>
            <button
              id="exit-match-btn"
              type="button"
              onClick={() => setConfirmExitOpen(true)}
              className="rounded-full border border-[#EF4444]/40 bg-[#EF4444]/15 px-2 py-1 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#EF4444]/25"
            >
              Salir
            </button>
          </div>
        </div>

        {/* Fila 2: Estado de turno + barra de tiempo */}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span
            className={`truncate text-xs font-bold ${
              view.isMyTurn ? 'text-[#F5B82E]' : 'text-[#B8CDC7]'
            }`}
          >
            {statusText}
          </span>
          {turnSecondsLeft !== null && view.isMyTurn && (
            <span
              className={`shrink-0 font-display text-xs font-black ${
                turnSecondsLeft <= 10 ? 'text-[#EF4444]' : 'text-[#F5B82E]'
              }`}
            >
              {turnSecondsLeft}s
            </span>
          )}
        </div>

        {timerProgressPct !== null && (
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all duration-500 ${
                timerProgressPct <= 22 ? 'bg-[#EF4444]' : 'bg-[#F5B82E]'
              }`}
              style={{ width: `${timerProgressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* Tira horizontal de jugadores (incluye botones de Robo ciego e insignias Turbo) */}
      <PlayersStrip
        players={view.players}
        viewerId={view.viewerId}
        turnDirection={view.turnDirection}
        isTurbo={isTurbo}
        botBubbles={botBubbles}
        onBlindSteal={(targetPlayerId) =>
          onDispatch({
            type: 'BLIND_STEAL',
            playerId: view.viewerId,
            targetPlayerId,
          })
        }
      />

      {/* Banner fase de revisión inicial (30s) */}
      {view.phase === 'REVIEW_PHASE' && (
        <div className="mx-3 mb-1 flex items-center justify-between gap-2 rounded-xl border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-3 py-2">
          <p className="text-xs font-semibold text-[#F7F4EC]">
            Ordena tus sub-manos antes de partir ({reviewSecondsLeft}s)
          </p>
          <button
            id="review-ready-btn"
            type="button"
            onClick={() => onDispatch({ type: 'MARK_READY', playerId: view.viewerId })}
            className="shrink-0 rounded-full bg-[#F5B82E] px-3 py-1 text-xs font-extrabold text-[#1A1204] hover:bg-[#FFCA4B] active:scale-95"
          >
            ¡Estoy listo!
          </button>
        </div>
      )}

      {/* Centro de la mesa: Mazo, Pozo y Juegos bajados */}
      <CenterTable
        view={view}
        cardBack={cardBack}
        selectedCard={selectedCard}
        onDrawDeck={() => onDispatch({ type: 'DRAW_FROM_DECK', playerId: view.viewerId })}
        onDrawDiscard={() => onDispatch({ type: 'DRAW_FROM_DISCARD', playerId: view.viewerId })}
        onDiscardCard={(cardId) =>
          onDispatch({ type: 'DISCARD', playerId: view.viewerId, cardId })
        }
        onLayOffCard={onLayOff}
      />

      {/* Sub-manos interactivas */}
      <div className="my-1.5">
        <StagingSlots
          view={view}
          stagingSlots={stagingSlots}
          selectedCardId={selectedCardId}
          onPlaceCard={onPlaceCardInSlot}
          onRemoveCard={onRemoveCardFromSlot}
          onClearSlots={onClearSlots}
          onRunAyuda={onRunAyuda}
          onMeld={onMeld}
        />
      </div>

      {/* Barra de Cartas de Acción (solo Modo Turbo) */}
      <TurboActionsBar view={view} onTriggerActionCard={handleTriggerActionCard} />

      {/* Abanico de mano del jugador */}
      <HandFan
        view={view}
        stagingSlots={stagingSlots}
        selectedCardId={selectedCardId}
        sortMode={sortMode}
        onSelectCard={onSelectCard}
        onToggleSort={onToggleSort}
        onDiscardCard={(cardId) =>
          onDispatch({ type: 'DISCARD', playerId: view.viewerId, cardId })
        }
      />

      {/* Registro compacto de eventos (visible solo en escritorio) */}
      {eventLog.length > 0 && (
        <aside className="pointer-events-none fixed bottom-3 left-3 hidden w-56 flex-col gap-1 rounded-xl border border-white/10 bg-black/50 p-2.5 text-[11px] text-[#B8CDC7] backdrop-blur lg:flex">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/60">
            Registro de mesa
          </span>
          {eventLog.slice(-4).map((line, i) => (
            <p key={i} className="truncate">
              {line}
            </p>
          ))}
        </aside>
      )}

      {/* Toast flotante */}
      {toast && (
        <div
          role="status"
          className={`pointer-events-none fixed left-1/2 z-40 max-w-[92vw] -translate-x-1/2 truncate rounded-full border border-white/20 bg-[#081C18]/95 px-4 py-1.5 text-xs font-bold text-[#F7F4EC] shadow-xl ${
            isTurbo ? 'bottom-[216px]' : 'bottom-[164px]'
          }`}
        >
          {toast}
        </div>
      )}

      {/* Aviso grande animado */}
      {callout && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <div
            key={callout.id}
            className={`animate-callout rounded-2xl border-2 px-6 py-3 text-center shadow-2xl ${
              callout.tone === 'gold'
                ? 'border-[#F5B82E] bg-[#0A2420]/95 text-[#F5B82E]'
                : callout.tone === 'success'
                  ? 'border-[#22C55E] bg-[#0A2420]/95 text-[#4ADE80]'
                  : callout.tone === 'cyan'
                    ? 'border-[#2DD4BF] bg-[#0A2420]/95 text-[#2DD4BF]'
                    : 'border-[#EF4444] bg-[#0A2420]/95 text-[#FCA5A5]'
            }`}
          >
            <p className="font-display text-3xl font-black tracking-tight">{callout.text}</p>
            {callout.subtitle && (
              <p className="mt-0.5 text-xs font-bold text-[#F7F4EC]">{callout.subtitle}</p>
            )}
          </div>
        </div>
      )}

      {/* Modales de Acciones Turbo (Objetivo, Atraco, Cambiazo, Visión) */}
      <TurboActionModals
        view={view}
        cardBack={cardBack}
        pendingActionCard={pendingActionCard}
        visionDismissed={visionDismissed}
        onCancelPending={() => setPendingActionCard(null)}
        onConfirmTargetAction={(actionCardId, targetPlayerId, targetCardIndex) => {
          setPendingActionCard(null);
          onDispatch({
            type: 'PLAY_ACTION_CARD',
            playerId: view.viewerId,
            actionCardId,
            targetPlayerId,
            targetCardIndex,
          });
        }}
        onConfirmCambiazo={(actionCardId, discardCardIds) => {
          setPendingActionCard(null);
          onDispatch({
            type: 'PLAY_ACTION_CARD',
            playerId: view.viewerId,
            actionCardId,
            discardCardIds,
          });
        }}
        onDismissVision={() => setVisionDismissed(true)}
      />

      {/* Modal de Puntajes / Fin de ronda / Podio */}
      <ScoreboardModal
        view={view}
        isOpen={scoreboardOpen}
        onClose={() => setScoreboardOpen(false)}
        onNextRound={() => onDispatch({ type: 'NEXT_ROUND' })}
        onExitToLobby={onExitToLobby}
      />

      {/* Confirmación de salida */}
      {confirmExitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-[340px] rounded-2xl border border-white/15 bg-[#0E2D28] p-5 text-center shadow-2xl">
            <h2 className="font-display text-lg font-black text-[#F7F4EC]">
              ¿Salir de la partida?
            </h2>
            <p className="mt-1.5 text-xs text-[#B8CDC7]">
              Tu partida queda guardada en este navegador: puedes continuarla desde el inicio.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                Seguir jugando
              </button>
              <button
                id="confirm-exit-btn"
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  onExitToLobby();
                }}
                className="flex-1 rounded-xl bg-[#EF4444] py-2 text-xs font-extrabold text-white hover:bg-[#DC2626]"
              >
                Salir al inicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
