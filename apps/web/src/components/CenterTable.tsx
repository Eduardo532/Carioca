import { useMemo, useState, type DragEvent } from 'react';
import {
  findCompatibleMeldsForCard,
  type Card,
  type PlayerGameView,
  type TableMeld,
} from '@carioca/game-engine';
import type { CardBackTheme } from '../state/useLocalGameStore.js';
import { CardBack, PlayingCard } from './PlayingCard.js';

export interface CenterTableProps {
  readonly view: PlayerGameView;
  readonly cardBack: CardBackTheme;
  readonly selectedCard: Card | null;
  readonly onDrawDeck: () => void;
  readonly onDrawDiscard: () => void;
  readonly onDiscardCard: (cardId: string) => void;
  readonly onLayOffCard: (cardId: string, meldId: string) => void;
}

export function CenterTable({
  view,
  cardBack,
  selectedCard,
  onDrawDeck,
  onDrawDiscard,
  onDiscardCard,
  onLayOffCard,
}: CenterTableProps) {
  const [dragOverPozo, setDragOverPozo] = useState(false);
  const [dragOverMeldId, setDragOverMeldId] = useState<string | null>(null);

  const canDraw = view.isMyTurn && view.phase === 'TURN_WAIT_DRAW';
  const canDiscard = view.isMyTurn && view.phase === 'TURN_PLAYING';

  const compatibleMeldIds = useMemo(() => {
    if (!view.canLayOffNow || !selectedCard) return new Set<string>();
    const matches = findCompatibleMeldsForCard(
      view.tableMelds,
      selectedCard,
      view.contract.allowJokers,
    );
    return new Set(matches.map((m) => m.id));
  }, [selectedCard, view.canLayOffNow, view.contract.allowJokers, view.tableMelds]);

  const meldsByOwner = useMemo(() => {
    const map = new Map<string, TableMeld[]>();
    for (const meld of view.tableMelds) {
      const list = map.get(meld.ownerId);
      if (list) list.push(meld);
      else map.set(meld.ownerId, [meld]);
    }
    return Array.from(map.entries());
  }, [view.tableMelds]);

  const getOwnerLabel = (ownerId: string) => {
    if (ownerId === view.viewerId) return 'Tus juegos';
    return view.players.find((p) => p.id === ownerId)?.name ?? 'Jugador';
  };

  const handlePozoClick = () => {
    if (canDraw && view.discardTop) {
      onDrawDiscard();
    } else if (canDiscard && selectedCard) {
      onDiscardCard(selectedCard.id);
    }
  };

  const handlePozoDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverPozo(false);
    if (!canDiscard) return;
    const cardId = e.dataTransfer.getData('text/carioca-card');
    if (cardId) onDiscardCard(cardId);
  };

  const handleMeldDrop = (e: DragEvent<HTMLButtonElement>, meldId: string) => {
    e.preventDefault();
    setDragOverMeldId(null);
    if (!view.canLayOffNow) return;
    const cardId = e.dataTransfer.getData('text/carioca-card');
    if (cardId) onLayOffCard(cardId, meldId);
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 py-1">
      {/* Mazo y Pozo */}
      <div className="flex items-center justify-center gap-5 py-1">
        {/* Mazo */}
        <button
          id="draw-deck-btn"
          type="button"
          onClick={onDrawDeck}
          disabled={!canDraw}
          className={`group relative flex flex-col items-center gap-1 rounded-xl p-1 transition ${
            canDraw
              ? 'cursor-pointer ring-2 ring-[#F5B82E] ring-offset-2 ring-offset-[#123C34] hover:scale-[1.03] active:scale-[0.98]'
              : 'cursor-default opacity-90'
          }`}
        >
          <div className="relative">
            {view.drawPileCount > 2 && (
              <div className="absolute -top-1 left-1 h-[86px] w-[62px] rounded-[10px] border border-white/25 bg-[#14304B]" />
            )}
            <CardBack theme={cardBack} size="md" className="relative z-10" />
            <span className="absolute -right-2 -top-2 z-20 rounded-full border border-white/20 bg-[#0A2420] px-1.5 py-0.5 text-[10px] font-extrabold text-[#F5B82E] shadow">
              {view.drawPileCount}
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#F7F4EC]">
            {canDraw ? 'Sacar del mazo' : 'Mazo'}
          </span>
        </button>

        {/* Pozo */}
        <div
          id="discard-pile-zone"
          onDragOver={(e) => {
            if (canDiscard) {
              e.preventDefault();
              setDragOverPozo(true);
            }
          }}
          onDragLeave={() => setDragOverPozo(false)}
          onDrop={handlePozoDrop}
          onClick={handlePozoClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePozoClick();
            }
          }}
          className={`relative flex flex-col items-center gap-1 rounded-xl p-1 transition ${
            (canDraw && view.discardTop) || (canDiscard && selectedCard) || dragOverPozo
              ? 'cursor-pointer ring-2 ring-[#F5B82E] ring-offset-2 ring-offset-[#123C34] hover:scale-[1.03]'
              : 'cursor-default'
          }`}
        >
          <div className="relative flex h-[86px] w-[68px] items-center justify-center">
            {/* Carta anterior del pozo asomándose debajo */}
            {view.discardPrevious && (
              <div className="pointer-events-none absolute -left-2 top-0.5 -rotate-6 opacity-65">
                <PlayingCard card={view.discardPrevious} size="md" />
              </div>
            )}
            {view.discardTop ? (
              <div className="relative z-10">
                <PlayingCard card={view.discardTop} size="md" />
              </div>
            ) : (
              <div className="flex h-[86px] w-[62px] items-center justify-center rounded-[10px] border-2 border-dashed border-white/25 bg-black/20 text-[10px] font-semibold text-[#B8CDC7]">
                Vacío
              </div>
            )}
          </div>
          <span
            className={`text-[11px] font-bold ${
              canDiscard && selectedCard ? 'text-[#F5B82E]' : 'text-[#F7F4EC]'
            }`}
          >
            {canDiscard && selectedCard
              ? 'Botar al pozo'
              : canDraw && view.discardTop
                ? 'Sacar del pozo'
                : 'Pozo'}
          </span>
        </div>
      </div>

      {/* Zona de juegos bajados en mesa */}
      <div className="min-h-[82px] flex-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/22 p-2.5">
        {meldsByOwner.length === 0 ? (
          <div className="flex h-full min-h-[62px] flex-col items-center justify-center text-center">
            <p className="text-xs font-semibold text-[#B8CDC7]">
              Todavía nadie se ha bajado en esta ronda
            </p>
            <p className="mt-0.5 text-[11px] text-[#B8CDC7]/75">
              {view.isFirstLap
                ? 'Primera vuelta: prepara tus cartas en las sub-manos'
                : `Contrato: ${view.contract.label}`}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {meldsByOwner.map(([ownerId, melds]) => (
              <div key={ownerId} className="flex flex-col gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#B8CDC7]">
                  {getOwnerLabel(ownerId)}
                </span>
                <div className="flex flex-wrap gap-2">
                  {melds.map((meld) => {
                    const isCompatible = compatibleMeldIds.has(meld.id);
                    const isHover = dragOverMeldId === meld.id;
                    return (
                      <button
                        key={meld.id}
                        type="button"
                        onClick={() => {
                          if (isCompatible && selectedCard) {
                            onLayOffCard(selectedCard.id, meld.id);
                          }
                        }}
                        onDragOver={(e) => {
                          if (view.canLayOffNow) {
                            e.preventDefault();
                            setDragOverMeldId(meld.id);
                          }
                        }}
                        onDragLeave={() => setDragOverMeldId(null)}
                        onDrop={(e) => handleMeldDrop(e, meld.id)}
                        className={`relative flex items-center rounded-xl border p-1 transition ${
                          isCompatible || isHover
                            ? 'meld-target-glow cursor-pointer border-[#F5B82E] bg-[#F5B82E]/15'
                            : 'cursor-default border-white/10 bg-black/25'
                        }`}
                      >
                        <div className="flex items-center">
                          {meld.cards.map((card, idx) => (
                            <div
                              key={card.id}
                              className={idx === 0 ? '' : '-ml-4'}
                              style={{ zIndex: idx + 1 }}
                            >
                              <PlayingCard card={card} size="xs" />
                            </div>
                          ))}
                        </div>
                        {isCompatible && (
                          <span className="ml-1.5 rounded-full bg-[#F5B82E] px-1.5 py-0.5 text-[9px] font-black text-[#1A1204]">
                            + Agregar
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
