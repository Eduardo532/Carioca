import { useMemo, useState, type DragEvent } from 'react';
import {
  validateContractMeld,
  validateMeldByKind,
  type Card,
  type PlayerGameView,
} from '@carioca/game-engine';
import { getRequirementLabel } from '../utils/cardFormat.js';
import { PlayingCard } from './PlayingCard.js';

export interface StagingSlotsProps {
  readonly view: PlayerGameView;
  readonly stagingSlots: readonly (readonly string[])[];
  readonly selectedCardId: string | null;
  readonly onPlaceCard: (cardId: string, slotIndex: number) => void;
  readonly onRemoveCard: (cardId: string, slotIndex: number) => void;
  readonly onClearSlots: () => void;
  readonly onRunAyuda: () => void;
  readonly onMeld: () => void;
}

export function StagingSlots({
  view,
  stagingSlots,
  selectedCardId,
  onPlaceCard,
  onRemoveCard,
  onClearSlots,
  onRunAyuda,
  onMeld,
}: StagingSlotsProps) {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

  const cardById = useMemo(() => {
    const map = new Map<string, Card>();
    for (const c of view.myHand) map.set(c.id, c);
    return map;
  }, [view.myHand]);

  const resolvedGroups = useMemo(
    () =>
      view.contract.requirements.map((_, idx) => {
        const ids = stagingSlots[idx] ?? [];
        return ids.map((id) => cardById.get(id)).filter((c): c is Card => c !== undefined);
      }),
    [cardById, stagingSlots, view.contract.requirements],
  );

  const contractValidation = useMemo(
    () => validateContractMeld(view.contract, resolvedGroups),
    [resolvedGroups, view.contract],
  );

  const totalStaged = resolvedGroups.reduce((sum, g) => sum + g.length, 0);
  const canSubmitMeld = view.canMeldNow && contractValidation.valid;

  if (view.myHasMelded) return null;

  const handleDrop = (e: DragEvent<HTMLDivElement>, slotIdx: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    const cardId = e.dataTransfer.getData('text/carioca-card');
    if (cardId) onPlaceCard(cardId, slotIdx);
  };

  return (
    <section
      aria-label="Sub-manos para armar contrato"
      className="mx-3 rounded-2xl border border-white/12 bg-black/28 px-2.5 py-2"
    >
      <div className="mb-1.5 flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1">
          <span className="whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider text-[#B8CDC7]">
            Sub-manos
          </span>
          {view.isFirstLap && (
            <span className="whitespace-nowrap rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#F5B82E]">
              1ª vuelta
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {totalStaged > 0 && (
            <button
              type="button"
              onClick={onClearSlots}
              className="whitespace-nowrap rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#B8CDC7] hover:bg-white/10 hover:text-white"
            >
              Limpiar
            </button>
          )}
          <button
            id="ayuda-btn"
            type="button"
            onClick={onRunAyuda}
            className="whitespace-nowrap rounded-full border border-[#2DD4BF]/50 bg-[#2DD4BF]/15 px-2 py-0.5 text-[10px] font-bold text-[#2DD4BF] transition hover:bg-[#2DD4BF]/25 active:scale-95"
          >
            ✦ Ayuda
          </button>
          <button
            id="meld-submit-btn"
            type="button"
            onClick={onMeld}
            disabled={!canSubmitMeld}
            className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition ${
              canSubmitMeld
                ? 'bg-[#F5B82E] text-[#1A1204] shadow-[0_0_12px_rgba(245,184,46,0.45)] hover:bg-[#FFCA4B] active:scale-95'
                : 'cursor-not-allowed bg-white/10 text-white/40'
            }`}
          >
            ¡Bajarse!
          </button>
        </div>
      </div>

      <div
        className={`grid gap-2 ${
          view.contract.requirements.length === 1
            ? 'grid-cols-1'
            : view.contract.requirements.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {view.contract.requirements.map((req, idx) => {
          const cards = resolvedGroups[idx] ?? [];
          const isFull = cards.length === req.exactLength;
          const slotCheck = isFull
            ? validateMeldByKind(req.kind, cards, {
                allowJokers: view.contract.allowJokers,
                exactLength: req.exactLength,
              })
            : { valid: false as const };
          const isTargetable = selectedCardId !== null && !isFull;
          const isDragHover = dragOverSlot === idx;
          const isWideSingle = req.exactLength >= 10;

          return (
            <div
              key={`${req.kind}-${idx}`}
              data-slot-index={idx}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(idx);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => handleDrop(e, idx)}
              onClick={() => {
                if (selectedCardId && !isFull) {
                  onPlaceCard(selectedCardId, idx);
                }
              }}
              className={`flex flex-col rounded-xl border p-1.5 transition ${
                slotCheck.valid
                  ? 'border-[#2DD4BF] bg-[#2DD4BF]/12'
                  : isDragHover || isTargetable
                    ? 'cursor-pointer border-[#F5B82E] bg-[#F5B82E]/12'
                    : 'border-dashed border-white/20 bg-black/20'
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                <span className="truncate text-[#F7F4EC]">
                  {getRequirementLabel(req.kind, idx, req.exactLength)}
                </span>
                <span
                  className={
                    slotCheck.valid
                      ? 'text-[#2DD4BF]'
                      : isFull
                        ? 'text-[#EF4444]'
                        : 'text-[#B8CDC7]'
                  }
                >
                  {cards.length}/{req.exactLength} {slotCheck.valid ? '✓' : ''}
                </span>
              </div>

              <div className="flex min-h-[56px] items-center justify-center">
                {cards.length === 0 ? (
                  <span className="text-center text-[10px] text-[#B8CDC7]/80">
                    {isTargetable ? 'Toca para poner aquí' : 'Arrastra o toca carta'}
                  </span>
                ) : (
                  <div className="flex items-center justify-center">
                    {cards.map((card, cIdx) => (
                      <div
                        key={card.id}
                        className={cIdx === 0 ? '' : isWideSingle ? '-ml-5' : '-ml-3'}
                        style={{ zIndex: cIdx + 1 }}
                      >
                        <PlayingCard
                          card={card}
                          size="xs"
                          onClick={() => onRemoveCard(card.id, idx)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
