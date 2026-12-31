import {
  CLASSIC_CONTRACTS,
  TURBO_CONTRACTS,
  type PlayerGameView,
} from '@carioca/game-engine';
import crownSvg from '@assets/ui/crown.svg';

export interface ScoreboardModalProps {
  readonly view: PlayerGameView;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onNextRound: () => void;
  readonly onExitToLobby: () => void;
}

export function ScoreboardModal({
  view,
  isOpen,
  onClose,
  onNextRound,
  onExitToLobby,
}: ScoreboardModalProps) {
  const isRoundScoring = view.phase === 'ROUND_SCORING';
  const isMatchFinished = view.phase === 'MATCH_FINISHED';

  if (!isOpen && !isRoundScoring && !isMatchFinished) return null;

  const sortedPlayers = [...view.players].sort((a, b) => a.totalScore - b.totalScore);
  const minScore = sortedPlayers[0]?.totalScore ?? 0;
  const latestRound = view.roundHistory[view.roundHistory.length - 1];
  const latestWinnerName = latestRound
    ? view.players.find((p) => p.id === latestRound.winnerId)?.name ?? 'Jugador'
    : null;

  const nextRoundNumber = view.config.roundNumbers[view.currentRoundIndex + 1];
  const contractList = view.config.mode === 'TURBO' ? TURBO_CONTRACTS : CLASSIC_CONTRACTS;
  const nextContract = nextRoundNumber
    ? contractList.find((c) => c.roundNumber === nextRoundNumber)
    : null;

  const matchWinners = view.players.filter((p) => view.winnerIds.includes(p.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tabla de puntajes"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-white/15 bg-[#0E2D28] shadow-2xl">
        <div className="border-b border-white/10 bg-black/25 px-5 py-4 text-center">
          {isMatchFinished ? (
            <>
              <img src={crownSvg} alt="" className="mx-auto mb-1 h-10 w-10" />
              <h2 className="font-display text-2xl font-black text-[#F5B82E]">
                ¡Partida terminada!
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#F7F4EC]">
                {matchWinners.length > 1
                  ? `Empate: ${matchWinners.map((p) => p.name).join(' y ')}`
                  : `Ganó ${matchWinners[0]?.name ?? 'Jugador'} con ${minScore} pts`}
              </p>
            </>
          ) : isRoundScoring && latestWinnerName ? (
            <>
              <span className="inline-block rounded-full bg-[#2DD4BF]/20 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#2DD4BF]">
                Ronda {view.currentRoundIndex + 1} de {view.totalRounds} · {view.contract.label}
              </span>
              <h2 className="font-display mt-1.5 text-2xl font-black text-[#F7F4EC]">
                ¡Ganó {latestWinnerName}!
              </h2>
              {nextContract && (
                <p className="mt-1 text-xs text-[#B8CDC7]">
                  Siguiente ronda:{' '}
                  <strong className="text-[#F5B82E]">{nextContract.label}</strong>
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-black text-[#F7F4EC]">
                Tabla de puntajes
              </h2>
              <p className="mt-0.5 text-xs text-[#B8CDC7]">
                Menor puntaje acumulado gana la partida
              </p>
            </>
          )}
        </div>

        <div className="max-h-[55dvh] overflow-auto px-4 py-3">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#B8CDC7]">
                <th className="py-2 pr-2">Jugador</th>
                {view.roundHistory.map((r, idx) => (
                  <th key={r.contractId + idx} className="px-1.5 py-2 text-center">
                    R{idx + 1}
                  </th>
                ))}
                <th className="py-2 pl-2 text-right text-[#F5B82E]">Total</th>
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((player) => {
                const isMe = player.id === view.viewerId;
                const isLeader = player.totalScore === minScore;
                return (
                  <tr
                    key={player.id}
                    className={`border-b border-white/5 ${isMe ? 'bg-white/6' : ''}`}
                  >
                    <td className="py-2.5 pr-2 font-bold text-[#F7F4EC]">
                      <span className="inline-flex items-center gap-1.5">
                        {isLeader && <img src={crownSvg} alt="" className="h-3.5 w-3.5" />}
                        {isMe ? `${player.name} (Tú)` : player.name}
                      </span>
                    </td>
                    {view.roundHistory.map((_, rIdx) => {
                      const pts = player.roundScores[rIdx];
                      return (
                        <td key={rIdx} className="px-1.5 py-2.5 text-center font-semibold">
                          {pts === 0 ? (
                            <span className="rounded-full bg-[#22C55E]/20 px-1.5 py-0.5 text-[#4ADE80]">
                              0
                            </span>
                          ) : (
                            <span className="text-[#B8CDC7]">{pts ?? '-'}</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-2 text-right font-display text-sm font-black text-[#F5B82E]">
                      {player.totalScore}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-black/20 px-4 py-3">
          {isMatchFinished ? (
            <button
              id="finish-back-lobby-btn"
              type="button"
              onClick={onExitToLobby}
              className="w-full rounded-xl bg-[#F5B82E] py-2.5 text-sm font-extrabold text-[#1A1204] transition hover:bg-[#FFCA4B] active:scale-[0.98]"
            >
              Volver al inicio
            </button>
          ) : isRoundScoring ? (
            <button
              id="next-round-btn"
              type="button"
              onClick={onNextRound}
              className="w-full rounded-xl bg-[#F5B82E] py-2.5 text-sm font-extrabold text-[#1A1204] transition hover:bg-[#FFCA4B] active:scale-[0.98]"
            >
              {view.isLastRound ? 'Ver podio final' : 'Repartir la siguiente'}
            </button>
          ) : (
            <button
              id="close-scoreboard-btn"
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/12 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              Cerrar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
