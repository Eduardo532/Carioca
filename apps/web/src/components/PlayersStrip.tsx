import type { OpponentPublicView } from '@carioca/game-engine';
import crownSvg from '@assets/ui/crown.svg';
import dealerSvg from '@assets/ui/dealer.svg';
import skipSvg from '@assets/ui/skip.svg';
import escudoSvg from '@assets/turbo/escudo.svg';

export interface PlayersStripProps {
  readonly players: readonly OpponentPublicView[];
  readonly viewerId: string;
  readonly turnDirection: 1 | -1;
  readonly isTurbo: boolean;
  readonly botBubbles: Readonly<Record<string, string>>;
  readonly onBlindSteal?: (targetPlayerId: string) => void;
}

export function PlayersStrip({
  players,
  viewerId,
  turnDirection,
  isTurbo,
  botBubbles,
  onBlindSteal,
}: PlayersStripProps) {
  const minScore = Math.min(...players.map((p) => p.totalScore));
  const hasAnyScore = players.some((p) => p.totalScore > 0);

  return (
    <section
      aria-label="Jugadores en la mesa"
      className="no-scrollbar flex items-center gap-2 overflow-x-auto px-3 py-1.5"
    >
      <div
        title={turnDirection === 1 ? 'Sentido horario' : 'Sentido inverso'}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/30 text-xs font-bold text-[#F5B82E]"
      >
        {turnDirection === 1 ? '→' : '←'}
      </div>

      {players.map((player) => {
        const isMe = player.id === viewerId;
        const isLeader = hasAnyScore && player.totalScore === minScore;
        const bubble = botBubbles[player.id];
        const stagingReady =
          !player.hasMelded &&
          player.stagingProgress.total > 0 &&
          player.stagingProgress.filled >= player.stagingProgress.total;

        return (
          <div
            key={player.id}
            className={`relative flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 transition ${
              player.isActive
                ? 'border-[#F5B82E] bg-[#F5B82E]/16 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
                : 'border-white/10 bg-black/28'
            }`}
          >
            {/* Avatar inicial */}
            <div
              className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                isMe
                  ? 'bg-[#2DD4BF] text-[#08221E]'
                  : player.isActive
                    ? 'bg-[#F5B82E] text-[#1A1204]'
                    : 'bg-white/15 text-[#F7F4EC]'
              }`}
            >
              {player.name.slice(0, 1).toUpperCase()}
              {isLeader && (
                <img
                  src={crownSvg}
                  alt="Líder"
                  className="absolute -right-1 -top-2.5 h-4 w-4"
                />
              )}
            </div>

            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-1">
                <span className="max-w-[70px] truncate text-xs font-bold text-[#F7F4EC]">
                  {isMe ? 'Tú' : player.name}
                </span>
                {player.isDealer && (
                  <img
                    src={dealerSvg}
                    alt="Reparte"
                    title="Reparte esta ronda"
                    className="h-3.5 w-3.5"
                  />
                )}
                {player.hasShield && (
                  <img
                    src={escudoSvg}
                    alt="Escudo"
                    title="Escudo activo"
                    className="h-3.5 w-3.5"
                  />
                )}
                {player.skipNextTurn && (
                  <img
                    src={skipSvg}
                    alt="Pierde turno"
                    title="Pierde su próximo turno (Descarga)"
                    className="h-3.5 w-3.5"
                  />
                )}
              </div>

              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#B8CDC7]">
                <span className="font-semibold text-white">{player.cardCount}🂠</span>
                {isTurbo && player.actionCardCount > 0 && (
                  <span className="font-bold text-[#F97316]">⚡{player.actionCardCount}</span>
                )}
                <span>·</span>
                <span>{player.totalScore}p</span>

                {player.hasMelded ? (
                  <span className="rounded-full bg-[#22C55E]/20 px-1.5 font-bold text-[#4ADE80]">
                    bajado
                  </span>
                ) : player.stagingProgress.total > 0 && player.stagingProgress.filled > 0 ? (
                  <span
                    className={`rounded-full px-1.5 font-bold ${
                      stagingReady
                        ? 'bg-[#22C55E]/25 text-[#4ADE80]'
                        : 'bg-white/10 text-[#B8CDC7]'
                    }`}
                  >
                    {player.stagingProgress.filled}/{player.stagingProgress.total}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Botón compacto de Robo ciego (Turbo) */}
            {player.canBeBlindStolen && onBlindSteal && (
              <button
                type="button"
                data-blind-steal-target={player.id}
                onClick={() => onBlindSteal(player.id)}
                className="ml-0.5 rounded-full bg-[#F5B82E] px-2 py-0.5 text-[10px] font-black text-[#1A1204] shadow transition hover:bg-[#FFCA4B] active:scale-95"
              >
                Robar
              </button>
            )}

            {/* Globo contextual de diálogo del bot */}
            {bubble && (
              <div className="pointer-events-none absolute -bottom-7 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#F5B82E]/60 bg-[#0A2420] px-2.5 py-0.5 text-[10px] font-bold text-[#F7F4EC] shadow-lg">
                {bubble}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
