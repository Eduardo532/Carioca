import type { ActionCard, PlayerGameView } from '@carioca/game-engine';
import escudoSvg from '@assets/turbo/escudo.svg';
import { TURBO_ACTION_META } from '../utils/turboMeta.js';

export interface TurboActionsBarProps {
  readonly view: PlayerGameView;
  readonly onTriggerActionCard: (card: ActionCard) => void;
}

export function TurboActionsBar({ view, onTriggerActionCard }: TurboActionsBarProps) {
  if (view.config.mode !== 'TURBO') return null;

  const actionsEnabled = view.config.turbo?.actionCardsEnabled ?? true;
  const blindStealEnabled = view.config.turbo?.blindStealEnabled ?? true;
  if (!actionsEnabled && !blindStealEnabled) return null;

  const canPlayCard = (card: ActionCard): boolean => {
    if (!view.isMyTurn || view.actionUsedThisTurn) return false;
    const meta = TURBO_ACTION_META[card.type];
    if (card.type === 'ESCUDO' && view.myHasShield) return false;
    if (meta.playableBeforeDraw) {
      return view.phase === 'TURN_WAIT_DRAW' || view.phase === 'TURN_PLAYING';
    }
    return view.phase === 'TURN_PLAYING';
  };

  return (
    <section
      aria-label="Acciones Turbo"
      className="mx-3 mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#F97316]/35 bg-[#F97316]/10 px-2.5 py-1.5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-[#F97316]">
          Acciones
        </span>

        {actionsEnabled ? (
          view.myActionCards.length === 0 ? (
            <span className="text-[10px] text-[#B8CDC7]/80">
              Sin cartas (bájate para ganar +1)
            </span>
          ) : (
            view.myActionCards.map((card) => {
              const meta = TURBO_ACTION_META[card.type];
              const playable = canPlayCard(card);
              return (
                <button
                  key={card.id}
                  type="button"
                  data-action-type={card.type}
                  disabled={!playable}
                  onClick={() => onTriggerActionCard(card)}
                  title={meta.shortDesc}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                    playable
                      ? 'cursor-pointer border-[#F97316] bg-[#0A2420] text-[#F7F4EC] shadow-[0_0_10px_rgba(249,115,22,0.35)] hover:bg-[#F97316] hover:text-white active:scale-95'
                      : 'cursor-not-allowed border-white/10 bg-black/25 text-white/45'
                  }`}
                >
                  <img src={meta.icon} alt="" className="h-4 w-4" />
                  <span>{meta.label}</span>
                </button>
              );
            })
          )
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {view.myHasShield && (
          <span
            title="Escudo activo: bloqueará el próximo ataque"
            className="inline-flex items-center gap-1 rounded-full bg-[#2DD4BF]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#2DD4BF]"
          >
            <img src={escudoSvg} alt="" className="h-3.5 w-3.5" />
            Escudo
          </span>
        )}
        {blindStealEnabled && (
          <span
            title="Robos ciegos restantes esta ronda"
            className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-[#F5B82E]"
          >
            Robos: {view.myBlindStealsRemaining}/3
          </span>
        )}
      </div>
    </section>
  );
}
