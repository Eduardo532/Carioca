import { useMemo } from 'react';
import type { Card, PlayerGameView } from '@carioca/game-engine';
import { formatCardShort, sortHandCards, type HandSortMode } from '../utils/cardFormat.js';
import { PlayingCard } from './PlayingCard.js';

export interface HandFanProps {
  readonly view: PlayerGameView;
  readonly stagingSlots: readonly (readonly string[])[];
  readonly selectedCardId: string | null;
  readonly sortMode: HandSortMode;
  readonly onSelectCard: (cardId: string | null) => void;
  readonly onToggleSort: () => void;
  readonly onDiscardCard: (cardId: string) => void;
}

export function HandFan({
  view,
  stagingSlots,
  selectedCardId,
  sortMode,
  onSelectCard,
  onToggleSort,
  onDiscardCard,
}: HandFanProps) {
  const stagedIds = useMemo(() => new Set(stagingSlots.flat()), [stagingSlots]);

  const visibleCards = useMemo(() => {
    const unstaged = view.myHand.filter((c) => !stagedIds.has(c.id));
    return sortHandCards(unstaged, sortMode);
  }, [sortMode, stagedIds, view.myHand]);

  const selectedCard: Card | null = useMemo(
    () => visibleCards.find((c) => c.id === selectedCardId) ?? null,
    [selectedCardId, visibleCards],
  );

  const canDiscard = view.isMyTurn && view.phase === 'TURN_PLAYING';

  // Cálculo dinámico exacto: garantiza que 1..14 cartas quepan siempre dentro de 390px sin recorte lateral
  const cardWidthPx = 62;
  const maxFanWidthPx = 354;
  const overlapMarginPx =
    visibleCards.length <= 1
      ? 0
      : Math.min(6, Math.floor((maxFanWidthPx - cardWidthPx) / (visibleCards.length - 1)) - cardWidthPx);

  return (
    <section
      aria-label="Tu mano de cartas"
      className="mt-auto border-t border-white/10 bg-[#081C18]/92 px-3 pb-3 pt-2 backdrop-blur"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F7F4EC]">
            Tu mano ({view.myHand.length}) ·{' '}
            <span className="text-[#F5B82E]">{view.myHandPoints} pts</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {canDiscard && selectedCard && (
            <button
              id="discard-selected-btn"
              type="button"
              onClick={() => onDiscardCard(selectedCard.id)}
              className="rounded-full bg-[#EF4444] px-3 py-1 text-xs font-extrabold text-white shadow-md transition hover:bg-[#DC2626] active:scale-95"
            >
              Botar {formatCardShort(selectedCard)}
            </button>
          )}
          <button
            id="sort-hand-btn"
            type="button"
            onClick={onToggleSort}
            className="rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-[#F7F4EC] hover:bg-white/15"
          >
            Ordenar: {sortMode === 'RANK' ? 'Número' : 'Pinta'}
          </button>
        </div>
      </div>

      {/* Abanico táctil */}
      <div className="flex min-h-[104px] items-end justify-center px-1 pb-1 pt-4">
        {visibleCards.length === 0 ? (
          <p className="pb-6 text-xs text-[#B8CDC7]">
            Todas tus cartas están en las sub-manos
          </p>
        ) : (
          <div className="flex items-end justify-center">
            {visibleCards.map((card, idx) => {
              const isSelected = card.id === selectedCardId;
              const isJustDrawn = card.id === view.lastDrawnCardId;
              return (
                <div
                  key={card.id}
                  style={{
                    marginLeft: idx === 0 ? 0 : `${overlapMarginPx}px`,
                    zIndex: isSelected ? 40 : idx + 1,
                  }}
                >
                  <PlayingCard
                    card={card}
                    size="md"
                    isSelected={isSelected}
                    isJustDrawn={isJustDrawn}
                    draggable
                    onClick={() => onSelectCard(isSelected ? null : card.id)}
                    onDragStartCard={(id) => onSelectCard(id)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
