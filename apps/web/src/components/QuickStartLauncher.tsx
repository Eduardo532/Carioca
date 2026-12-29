import { useState } from 'react';
import { CLASSIC_PRESETS } from '@carioca/game-engine';
import heartSvg from '@assets/suits/heart.svg';
import spadeSvg from '@assets/suits/spade.svg';
import jokerSvg from '@assets/cards/joker.svg';
import type {
  CardBackTheme,
  FeltTheme,
  NewMatchOptions,
  UserPrefs,
} from '../state/useLocalGameStore.js';

type PresetKey = 'RAPIDA' | 'CASUAL' | 'COMPLETA';

const PRESET_META: Record<PresetKey, { label: string; desc: string; rounds: readonly number[] }> = {
  RAPIDA: {
    label: 'Rápida',
    desc: '3 rondas · 2 tríos, 1+1, Escala sucia',
    rounds: CLASSIC_PRESETS.RAPIDA,
  },
  CASUAL: {
    label: 'Casual',
    desc: '5 rondas · Mezcla clásica hasta Escala real',
    rounds: CLASSIC_PRESETS.CASUAL,
  },
  COMPLETA: {
    label: 'Completa',
    desc: '10 rondas · Todos los contratos',
    rounds: CLASSIC_PRESETS.COMPLETA,
  },
};

export interface QuickStartLauncherProps {
  readonly prefs: UserPrefs;
  readonly hasSavedMatch: boolean;
  readonly savedMatchInfo: {
    readonly contractLabel: string;
    readonly roundIndex: number;
    readonly totalRounds: number;
  } | null;
  readonly onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  readonly onStartMatch: (options: NewMatchOptions) => void;
  readonly onResumeMatch: () => void;
}

export function QuickStartLauncher({
  prefs,
  hasSavedMatch,
  savedMatchInfo,
  onUpdatePrefs,
  onStartMatch,
  onResumeMatch,
}: QuickStartLauncherProps) {
  const [name, setName] = useState(prefs.playerName);
  const [botCount, setBotCount] = useState<number>(3);
  const [preset, setPreset] = useState<PresetKey>('RAPIDA');
  const [turnTime, setTurnTime] = useState<number | null>(45);

  const handleStart = () => {
    onStartMatch({
      playerName: name,
      botCount,
      roundNumbers: PRESET_META[preset].rounds,
      turnTimeSeconds: turnTime,
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-between px-4 py-6">
      <div>
        {/* Cabecera de marca genérica */}
        <header className="mb-5 flex flex-col items-center text-center">
          <div className="mb-2 flex items-center justify-center">
            <div className="card-shadow flex h-14 w-10 -rotate-10 flex-col items-center justify-between rounded-[9px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#D92B4B]">
              <span className="font-display self-start text-[11px] font-black leading-none">A</span>
              <img src={heartSvg} alt="" className="h-5 w-5" />
            </div>
            <div className="card-shadow z-10 -mx-2 flex h-16 w-12 flex-col items-center justify-between rounded-[9px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#7C3AED]">
              <span className="font-display self-start text-[9px] font-black leading-none">JK</span>
              <img src={jokerSvg} alt="" className="h-7 w-7" />
            </div>
            <div className="card-shadow flex h-14 w-10 rotate-10 flex-col items-center justify-between rounded-[9px] border border-[#D8D2C5] bg-[#FFFDF8] p-1 text-[#1B232E]">
              <span className="font-display self-start text-[11px] font-black leading-none">K</span>
              <img src={spadeSvg} alt="" className="h-5 w-5" />
            </div>
          </div>

          <h1 className="font-display text-3xl font-black tracking-tight text-[#F7F4EC]">
            CARIOCA
          </h1>
          <p className="mt-0.5 text-xs text-[#B8CDC7]">
            Modo Clásico contra bots · Multijugador local en próximas fases
          </p>
        </header>

        {/* Tarjeta principal de configuración */}
        <section className="space-y-4 rounded-2xl border border-white/12 bg-[#081C18]/82 p-4 shadow-2xl backdrop-blur">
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

          {/* Nombre */}
          <div>
            <label
              htmlFor="player-name-input"
              className="mb-1 block text-xs font-bold text-[#B8CDC7]"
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
              className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-white/40 focus:border-[#F5B82E] focus:outline-none"
            />
          </div>

          {/* Rivales bots */}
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

          {/* Rondas */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#B8CDC7]">Rondas</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(PRESET_META) as PresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreset(key)}
                  className={`rounded-xl py-2 text-xs font-extrabold transition ${
                    preset === key
                      ? 'bg-[#F5B82E] text-[#1A1204]'
                      : 'bg-white/8 text-[#F7F4EC] hover:bg-white/15'
                  }`}
                >
                  {PRESET_META[key].label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-[#B8CDC7]">{PRESET_META[preset].desc}</p>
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

          {/* Estilo de paño y reverso (assets Figma) */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3">
            <div>
              <span className="mb-1 block text-[11px] font-bold text-[#B8CDC7]">Paño</span>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'emerald', label: 'Esmeralda' },
                    { id: 'night', label: 'Nocturno' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ feltTheme: item.id as FeltTheme })}
                    className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${
                      prefs.feltTheme === item.id
                        ? 'bg-white text-[#0A2420]'
                        : 'bg-white/8 text-[#B8CDC7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-bold text-[#B8CDC7]">Reverso</span>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'classic', label: 'Clásico' },
                    { id: 'geometric', label: 'Geom.' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ cardBack: item.id as CardBackTheme })}
                    className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${
                      prefs.cardBack === item.id
                        ? 'bg-white text-[#0A2420]'
                        : 'bg-white/8 text-[#B8CDC7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* CTA principal fijo abajo en móvil */}
      <div className="mt-5">
        <button
          id="start-bots-match-btn"
          type="button"
          onClick={handleStart}
          className="font-display w-full rounded-2xl bg-[#F5B82E] py-3.5 text-base font-black tracking-wide text-[#1A1204] shadow-[0_8px_24px_rgba(245,184,46,0.35)] transition hover:bg-[#FFCA4B] active:scale-[0.98]"
        >
          Repartir contra bots
        </button>
      </div>
    </main>
  );
}
