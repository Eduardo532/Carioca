import { useState } from 'react';
import { CLASSIC_CONTRACTS, CLASSIC_PRESETS } from '@carioca/game-engine';
import heartSvg from '@assets/suits/heart.svg';
import spadeSvg from '@assets/suits/spade.svg';
import jokerSvg from '@assets/cards/joker.svg';
import type { NewMatchOptions, UserPrefs } from '../state/useLocalGameStore.js';

type LobbyTab = 'BOTS' | 'LAN' | 'CODE';
type PresetKey = 'RAPIDA' | 'CASUAL' | 'COMPLETA' | 'CUSTOM';

const PRESETS: Record<Exclude<PresetKey, 'CUSTOM'>, { label: string; desc: string; rounds: readonly number[] }> = {
  RAPIDA: {
    label: 'Rápida',
    desc: '3 rondas · 2 tríos, 1 trío y 1 escala, Escala sucia',
    rounds: CLASSIC_PRESETS.RAPIDA,
  },
  CASUAL: {
    label: 'Casual',
    desc: '5 rondas · Progresión clásica hasta Escala real',
    rounds: CLASSIC_PRESETS.CASUAL,
  },
  COMPLETA: {
    label: 'Completa',
    desc: '10 rondas · Todos los contratos oficiales',
    rounds: CLASSIC_PRESETS.COMPLETA,
  },
};

const HOW_TO_PLAY_STEPS = [
  { num: '1', title: 'Arma tus sub-manos', text: 'Toca o arrastra tus cartas a los espacios del contrato mientras esperas tu turno.' },
  { num: '2', title: 'Roba y bota', text: 'En tu turno saca 1 carta del Mazo o del Pozo, y al cerrar bota 1 carta.' },
  { num: '3', title: '¡Bájate y agrega!', text: 'Desde la 2ª vuelta bájate con el contrato exacto (o usa ✦ Ayuda). En turnos siguientes agrega cartas a la mesa.' },
  { num: '4', title: 'Haz ¡CHAN!', text: 'Quien se queda sin cartas suma 0 puntos. Al final gana quien tenga el puntaje total más bajo.' },
] as const;

export interface LobbyScreenProps {
  readonly prefs: UserPrefs;
  readonly hasSavedMatch: boolean;
  readonly savedMatchInfo: {
    readonly contractLabel: string;
    readonly roundIndex: number;
    readonly totalRounds: number;
  } | null;
  readonly onOpenRules: () => void;
  readonly onOpenSettings: () => void;
  readonly onStartMatch: (options: NewMatchOptions) => void;
  readonly onResumeMatch: () => void;
}

export function LobbyScreen({
  prefs,
  hasSavedMatch,
  savedMatchInfo,
  onOpenRules,
  onOpenSettings,
  onStartMatch,
  onResumeMatch,
}: LobbyScreenProps) {
  const [tab, setTab] = useState<LobbyTab>('BOTS');
  const [name, setName] = useState(prefs.playerName);
  const [botCount, setBotCount] = useState<number>(3);
  const [preset, setPreset] = useState<PresetKey>('RAPIDA');
  const [customRounds, setCustomRounds] = useState<number[]>([1, 2, 4, 9]);
  const [turnTime, setTurnTime] = useState<number | null>(45);
  const [roomCode, setRoomCode] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const selectedRounds =
    preset === 'CUSTOM' ? customRounds : PRESETS[preset].rounds;

  const toggleCustomRound = (roundNum: number) => {
    setCustomRounds((prev) => {
      if (prev.includes(roundNum)) {
        if (prev.length === 1) return prev; // Siempre al menos 1 ronda
        return prev.filter((r) => r !== roundNum);
      }
      return [...prev, roundNum].sort((a, b) => a - b);
    });
  };

  const handleStart = () => {
    onStartMatch({
      playerName: name,
      botCount,
      roundNumbers: selectedRounds,
      turnTimeSeconds: turnTime,
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pb-6 pt-3">
      {/* Barra superior con accesos rápidos */}
      <nav aria-label="Utilidades" className="mb-3 flex items-center justify-end gap-1.5">
        <button
          id="lobby-open-rules-btn"
          type="button"
          onClick={onOpenRules}
          className="rounded-full border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-bold text-[#F7F4EC] hover:bg-white/12"
        >
          ? Reglas
        </button>
        <button
          id="lobby-open-settings-btn"
          type="button"
          onClick={onOpenSettings}
          className="rounded-full border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-bold text-[#F7F4EC] hover:bg-white/12"
        >
          ⚙ Ajustes
        </button>
      </nav>

      {/* Cabecera */}
      <header className="mb-4 flex flex-col items-center text-center">
        <div className="mb-2 flex items-center justify-center">
          <div className="card-shadow flex h-13 w-9 -rotate-10 flex-col items-center justify-between rounded-[8px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#D92B4B]">
            <span className="font-display self-start text-[10px] font-black leading-none">A</span>
            <img src={heartSvg} alt="" className="h-4.5 w-4.5" />
          </div>
          <div className="card-shadow z-10 -mx-2 flex h-15 w-11 flex-col items-center justify-between rounded-[9px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#7C3AED]">
            <span className="font-display self-start text-[9px] font-black leading-none">JK</span>
            <img src={jokerSvg} alt="" className="h-6.5 w-6.5" />
          </div>
          <div className="card-shadow flex h-13 w-9 rotate-10 flex-col items-center justify-between rounded-[8px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#1B232E]">
            <span className="font-display self-start text-[10px] font-black leading-none">K</span>
            <img src={spadeSvg} alt="" className="h-4.5 w-4.5" />
          </div>
        </div>

        <h1 className="font-display text-3xl font-black tracking-tight text-[#F7F4EC]">
          CARIOCA
        </h1>
        <p className="mt-0.5 text-xs text-[#B8CDC7]">
          Contra bots o con tus amigos en red local · Sin cuentas ni internet
        </p>
      </header>

      {/* Tarjeta principal del Lobby */}
      <section className="rounded-2xl border border-white/12 bg-[#081C18]/85 p-4 shadow-2xl backdrop-blur">
        {/* Nombre siempre visible */}
        <div className="mb-3">
          <label
            htmlFor="player-name-input"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#B8CDC7]"
          >
            Tu nombre
          </label>
          <input
            id="player-name-input"
            type="text"
            maxLength={20}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jugador"
            className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 text-sm font-semibold text-white placeholder:text-white/40 focus:border-[#F5B82E] focus:outline-none"
          />
        </div>

        {/* Pestañas de modo de partida */}
        <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-black/35 p-1">
          {(
            [
              { id: 'BOTS', label: 'vs Bots' },
              { id: 'LAN', label: 'Sala Wi-Fi' },
              { id: 'CODE', label: 'Con código' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              id={`lobby-tab-${item.id.toLowerCase()}`}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg py-1.5 text-xs font-extrabold transition ${
                tab === item.id
                  ? 'bg-[#F5B82E] text-[#1A1204]'
                  : 'text-[#B8CDC7] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'BOTS' && (
          <div className="space-y-3.5">
            {hasSavedMatch && savedMatchInfo && (
              <button
                id="resume-saved-btn"
                type="button"
                onClick={onResumeMatch}
                className="flex w-full items-center justify-between rounded-xl border border-[#F5B82E] bg-[#F5B82E]/15 px-3.5 py-2.5 text-left transition hover:bg-[#F5B82E]/25 active:scale-[0.99]"
              >
                <div>
                  <p className="text-xs font-extrabold text-[#F5B82E]">
                    Continuar partida guardada
                  </p>
                  <p className="text-[11px] text-[#F7F4EC]/85">
                    Ronda {savedMatchInfo.roundIndex}/{savedMatchInfo.totalRounds} ·{' '}
                    {savedMatchInfo.contractLabel}
                  </p>
                </div>
                <span className="text-sm font-black text-[#F5B82E]">→</span>
              </button>
            )}

            {/* Rivales */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#B8CDC7]">Rivales (bots)</span>
                <span className="text-[11px] text-[#B8CDC7]/80">
                  Mesa de {botCount + 1} jugadores
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBotCount(n)}
                    className={`rounded-xl py-2 text-sm font-extrabold transition ${
                      botCount === n
                        ? 'bg-[#F5B82E] text-[#1A1204]'
                        : 'bg-white/8 text-[#F7F4EC] hover:bg-white/15'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Rondas + Elegir rondas */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#B8CDC7]">Rondas (Clásico)</span>
                <span className="text-[11px] font-semibold text-[#2DD4BF]">
                  {selectedRounds.length} {selectedRounds.length === 1 ? 'ronda' : 'rondas'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { key: 'RAPIDA', label: 'Rápida' },
                    { key: 'CASUAL', label: 'Casual' },
                    { key: 'COMPLETA', label: 'Completa' },
                    { key: 'CUSTOM', label: 'Elegir' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    id={`preset-${item.key.toLowerCase()}-btn`}
                    type="button"
                    onClick={() => setPreset(item.key)}
                    className={`rounded-xl py-2 text-[11px] font-extrabold transition ${
                      preset === item.key
                        ? 'bg-[#F5B82E] text-[#1A1204]'
                        : 'bg-white/8 text-[#F7F4EC] hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {preset !== 'CUSTOM' ? (
                <p className="mt-1.5 text-[11px] text-[#B8CDC7]">{PRESETS[preset].desc}</p>
              ) : (
                <div className="mt-2 rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <div className="mb-2 flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#B8CDC7]">
                      Toca las rondas que quieres jugar:
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomRounds([...CLASSIC_PRESETS.COMPLETA])}
                      className="font-bold text-[#2DD4BF] hover:underline"
                    >
                      Todas
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CLASSIC_CONTRACTS.map((c) => {
                      const active = customRounds.includes(c.roundNumber);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-custom-round={c.roundNumber}
                          onClick={() => toggleCustomRound(c.roundNumber)}
                          className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                            active
                              ? 'border-[#2DD4BF] bg-[#2DD4BF]/18 text-white'
                              : 'border-white/10 bg-white/5 text-[#B8CDC7]/75 hover:bg-white/10'
                          }`}
                        >
                          <span className={active ? 'font-extrabold text-[#2DD4BF]' : ''}>
                            {c.roundNumber}.
                          </span>{' '}
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Tiempo por turno */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#B8CDC7]">
                Tiempo por turno
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: '30 s', value: 30 },
                  { label: '45 s', value: 45 },
                  { label: '60 s', value: 60 },
                  { label: 'Sin límite', value: null },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setTurnTime(opt.value)}
                    className={`rounded-xl py-2 text-[11px] font-bold transition ${
                      turnTime === opt.value
                        ? 'bg-[#2DD4BF] text-[#07221E]'
                        : 'bg-white/8 text-[#F7F4EC] hover:bg-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'LAN' && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-black/22 p-4 text-center">
            <span className="inline-block rounded-full bg-[#2DD4BF]/20 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2DD4BF]">
              Disponible en Fase 6 · Wi-Fi LAN
            </span>
            <p className="text-sm font-bold text-white">Sala local por Wi-Fi + Código QR</p>
            <p className="text-xs leading-relaxed text-[#B8CDC7]">
              Crea una mesa en tu red Wi-Fi local (sin internet): tus amigos escanean el QR desde
              el celular y entran al instante. En la app Android también funcionará por{' '}
              <strong className="text-white">Bluetooth / Wi-Fi Direct</strong>.
            </p>
          </div>
        )}

        {tab === 'CODE' && (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="room-code-input"
                className="mb-1 block text-xs font-bold text-[#B8CDC7]"
              >
                Código de sala local (4 letras)
              </label>
              <input
                id="room-code-input"
                type="text"
                maxLength={4}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                placeholder="ABCD"
                className="font-display w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-center text-2xl font-black tracking-[0.35em] text-[#F5B82E] placeholder:text-white/25 focus:border-[#F5B82E] focus:outline-none"
              />
            </div>
            <p className="text-center text-[11px] text-[#B8CDC7]">
              La conexión a salas locales por código se habilita junto al servidor LAN en la Fase 6.
            </p>
          </div>
        )}
      </section>

      {/* CTA principal */}
      {tab === 'BOTS' && (
        <div className="mt-4">
          <button
            id="start-bots-match-btn"
            type="button"
            onClick={handleStart}
            className="font-display w-full rounded-2xl bg-[#F5B82E] py-3.5 text-base font-black tracking-wide text-[#1A1204] shadow-[0_8px_24px_rgba(245,184,46,0.35)] transition hover:bg-[#FFCA4B] active:scale-[0.98]"
          >
            Repartir contra bots
          </button>
        </div>
      )}

      {/* Guía rápida colapsable */}
      <section className="mt-4">
        <button
          id="toggle-guide-btn"
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/22 px-3.5 py-2.5 text-xs font-bold text-[#B8CDC7] hover:text-white"
        >
          <span>¿Cómo se juega Carioca? (4 pasos)</span>
          <span>{showGuide ? '▲' : '▼'}</span>
        </button>

        {showGuide && (
          <div className="mt-2 grid grid-cols-1 gap-2">
            {HOW_TO_PLAY_STEPS.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-black/28 p-2.5"
              >
                <span className="font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B82E] text-xs font-black text-[#1A1204]">
                  {step.num}
                </span>
                <div>
                  <p className="text-xs font-extrabold text-white">{step.title}</p>
                  <p className="text-[11px] text-[#B8CDC7]">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
