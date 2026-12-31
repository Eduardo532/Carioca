import { useState } from 'react';
import type { ActionCard, Card, PlayerGameView } from '@carioca/game-engine';
import escudoSvg from '@assets/turbo/escudo.svg';
import type { CardBackTheme } from '../state/useLocalGameStore.js';
import { TURBO_ACTION_META } from '../utils/turboMeta.js';
import { CardBack, PlayingCard } from './PlayingCard.js';

export interface TurboActionModalsProps {
  readonly view: PlayerGameView;
  readonly cardBack: CardBackTheme;
  readonly pendingActionCard: ActionCard | null;
  readonly visionDismissed: boolean;
  readonly onCancelPending: () => void;
  readonly onConfirmTargetAction: (
    actionCardId: string,
    targetPlayerId: string,
    targetCardIndex?: number,
  ) => void;
  readonly onConfirmCambiazo: (actionCardId: string, discardCardIds: string[]) => void;
  readonly onDismissVision: () => void;
}

export function TurboActionModals({
  view,
  cardBack,
  pendingActionCard,
  visionDismissed,
  onCancelPending,
  onConfirmTargetAction,
  onConfirmCambiazo,
  onDismissVision,
}: TurboActionModalsProps) {
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [cambiazoIds, setCambiazoIds] = useState<string[]>([]);

  const opponents = view.players.filter((p) => p.id !== view.viewerId && p.cardCount > 0);

  // 1) Modal privado de Visión (próximas 3 cartas del mazo)
  if (view.visionPeekCards && !visionDismissed) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Visión del mazo"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-[360px] rounded-2xl border border-[#8B3DFF]/60 bg-[#0E2D28] p-5 text-center shadow-2xl">
          <div className="mb-1 flex items-center justify-center gap-2">
            <img src={TURBO_ACTION_META.VISION.icon} alt="" className="h-7 w-7" />
            <h2 className="font-display text-xl font-black text-white">Visión del mazo</h2>
          </div>
          <p className="text-xs text-[#B8CDC7]">
            Estas son las próximas cartas que saldrán del mazo (de izquierda a derecha):
          </p>

          <div className="my-4 flex items-center justify-center gap-3">
            {view.visionPeekCards.length === 0 ? (
              <p className="text-xs text-[#B8CDC7]">No quedan cartas en el mazo.</p>
            ) : (
              view.visionPeekCards.map((c: Card, i: number) => (
                <div key={c.id} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-[#F5B82E]">#{i + 1}</span>
                  <PlayingCard card={c} size="md" />
                </div>
              ))
            )}
          </div>

          <button
            id="close-vision-btn"
            type="button"
            onClick={onDismissVision}
            className="w-full rounded-xl bg-[#F5B82E] py-2.5 text-sm font-extrabold text-[#1A1204] hover:bg-[#FFCA4B]"
          >
            Entendido
          </button>
        </div>
      </div>
    );
  }

  if (!pendingActionCard) return null;

  const meta = TURBO_ACTION_META[pendingActionCard.type];

  // 2) Modal de Cambiazo (elegir 3 cartas de tu mano)
  if (meta.needsDiscard3) {
    const required = Math.min(3, view.myHand.length);
    const togglePick = (cardId: string) => {
      setCambiazoIds((prev) => {
        if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
        if (prev.length >= required) return prev;
        return [...prev, cardId];
      });
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Elegir cartas para Cambiazo"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-[390px] rounded-2xl border border-[#F97316]/50 bg-[#0E2D28] p-4 shadow-2xl">
          <div className="mb-2 flex items-center gap-2">
            <img src={meta.icon} alt="" className="h-7 w-7" />
            <div>
              <h2 className="font-display text-lg font-black text-white">Cambiazo</h2>
              <p className="text-[11px] text-[#B8CDC7]">
                Elige {required} cartas para botar y cambiar por {required} nuevas del mazo (
                {cambiazoIds.length}/{required})
              </p>
            </div>
          </div>

          <div className="my-3 flex max-h-[42dvh] flex-wrap justify-center gap-2 overflow-y-auto py-2">
            {view.myHand.map((c) => {
              const picked = cambiazoIds.includes(c.id);
              return (
                <PlayingCard
                  key={c.id}
                  card={c}
                  size="sm"
                  isSelected={picked}
                  onClick={() => togglePick(c.id)}
                />
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setCambiazoIds([]);
                onCancelPending();
              }}
              className="flex-1 rounded-xl bg-white/10 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              Cancelar
            </button>
            <button
              id="confirm-cambiazo-btn"
              type="button"
              disabled={cambiazoIds.length !== required}
              onClick={() => {
                const chosen = [...cambiazoIds];
                setCambiazoIds([]);
                onConfirmCambiazo(pendingActionCard.id, chosen);
              }}
              className="flex-1 rounded-xl bg-[#F97316] py-2.5 text-xs font-extrabold text-white disabled:opacity-40"
            >
              Cambiar ({cambiazoIds.length}/{required})
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3) Modal selector de rival (Atraco, Intercambio, Bomba)
  const chosenTarget = opponents.find((p) => p.id === selectedTargetId) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Elegir objetivo para ${meta.label}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-[370px] rounded-2xl border border-[#F97316]/50 bg-[#0E2D28] p-4 shadow-2xl">
        <div className="mb-3 flex items-center gap-2.5">
          <img src={meta.icon} alt="" className="h-8 w-8 shrink-0" />
          <div>
            <h2 className="font-display text-lg font-black text-white">{meta.label}</h2>
            <p className="text-[11px] text-[#B8CDC7]">{meta.shortDesc}</p>
          </div>
        </div>

        {meta.needsCardIndex && chosenTarget ? (
          <div>
            <p className="mb-2 text-xs font-bold text-[#F5B82E]">
              Elige una carta boca abajo de {chosenTarget.name}:
            </p>
            <div className="my-3 flex flex-wrap justify-center gap-1.5">
              {Array.from({ length: chosenTarget.cardCount }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedTargetId(null);
                    onConfirmTargetAction(pendingActionCard.id, chosenTarget.id, idx);
                  }}
                  className="transition hover:-translate-y-1 active:scale-95"
                >
                  <CardBack theme={cardBack} size="xs" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSelectedTargetId(null)}
              className="w-full rounded-xl bg-white/10 py-2 text-xs font-bold text-white"
            >
              Volver a elegir rival
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {opponents.map((opp) => (
              <button
                key={opp.id}
                type="button"
                onClick={() => {
                  if (meta.needsCardIndex && !opp.hasShield) {
                    setSelectedTargetId(opp.id);
                  } else {
                    setSelectedTargetId(null);
                    onConfirmTargetAction(pendingActionCard.id, opp.id);
                  }
                }}
                className="flex w-full items-center justify-between rounded-xl border border-white/12 bg-black/25 px-3.5 py-2.5 text-left transition hover:border-[#F97316] hover:bg-[#F97316]/15"
              >
                <div>
                  <p className="text-sm font-extrabold text-white">{opp.name}</p>
                  <p className="text-[11px] text-[#B8CDC7]">
                    {opp.cardCount} cartas · {opp.hasMelded ? 'ya bajado' : 'sin bajarse'}
                  </p>
                </div>
                {opp.hasShield ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2DD4BF]/20 px-2 py-0.5 text-[10px] font-bold text-[#2DD4BF]">
                    <img src={escudoSvg} alt="" className="h-3.5 w-3.5" />
                    Escudo
                  </span>
                ) : (
                  <span className="text-xs font-black text-[#F97316]">Elegir →</span>
                )}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setSelectedTargetId(null);
                onCancelPending();
              }}
              className="mt-2 w-full rounded-xl bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
