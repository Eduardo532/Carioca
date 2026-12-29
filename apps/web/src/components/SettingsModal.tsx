import { audioManager } from '../audio/audioManager.js';
import type { CardBackTheme, FeltTheme, UserPrefs } from '../state/useLocalGameStore.js';

export interface SettingsModalProps {
  readonly isOpen: boolean;
  readonly prefs: UserPrefs;
  readonly onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  readonly onResetPrefs: () => void;
  readonly onClose: () => void;
}

function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? 'bg-[#2DD4BF]' : 'bg-white/20'
      }`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  isOpen,
  prefs,
  onUpdatePrefs,
  onResetPrefs,
  onClose,
}: SettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes del juego"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
    >
      <div className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-white/15 bg-[#0E2D28] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-4 py-3">
          <h2 className="font-display text-lg font-black text-[#F7F4EC]">Ajustes</h2>
          <button
            id="close-settings-btn"
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#F5B82E] px-3.5 py-1 text-xs font-extrabold text-[#1A1204] hover:bg-[#FFCA4B]"
          >
            Listo
          </button>
        </div>

        <div className="max-h-[75dvh] space-y-4 overflow-y-auto px-4 py-4 text-xs">
          {/* Efectos de sonido */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-white">Efectos de sonido</p>
                <p className="text-[11px] text-[#B8CDC7]">Cartas, bajadas, avisos y ¡CHAN!</p>
              </div>
              <ToggleSwitch
                id="toggle-sfx"
                label="Activar efectos de sonido"
                checked={prefs.sfxEnabled}
                onChange={(v) => onUpdatePrefs({ sfxEnabled: v })}
              />
            </div>

            <div className="flex items-center gap-2.5">
              <input
                aria-label="Volumen de efectos"
                type="range"
                min={0}
                max={100}
                disabled={!prefs.sfxEnabled}
                value={prefs.sfxVolume}
                onChange={(e) => onUpdatePrefs({ sfxVolume: Number(e.target.value) })}
                className="flex-1 accent-[#F5B82E] disabled:opacity-40"
              />
              <span className="w-8 text-right font-bold text-[#F5B82E]">{prefs.sfxVolume}%</span>
              <button
                type="button"
                disabled={!prefs.sfxEnabled}
                onClick={() => audioManager.playSfx('meld')}
                className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/20 disabled:opacity-40"
              >
                Probar
              </button>
            </div>
          </div>

          {/* Música */}
          <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-white">Música de mesa</p>
                <p className="text-[11px] text-[#B8CDC7]">Acordes suaves durante la partida</p>
              </div>
              <ToggleSwitch
                id="toggle-music"
                label="Activar música"
                checked={prefs.musicEnabled}
                onChange={(v) => onUpdatePrefs({ musicEnabled: v })}
              />
            </div>

            <div className="flex items-center gap-2.5">
              <input
                aria-label="Volumen de música"
                type="range"
                min={0}
                max={100}
                disabled={!prefs.musicEnabled}
                value={prefs.musicVolume}
                onChange={(e) => onUpdatePrefs({ musicVolume: Number(e.target.value) })}
                className="flex-1 accent-[#2DD4BF] disabled:opacity-40"
              />
              <span className="w-8 text-right font-bold text-[#2DD4BF]">{prefs.musicVolume}%</span>
            </div>
          </div>

          {/* Vibración y avisos */}
          <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-white">Vibración háptica</p>
                <p className="text-[11px] text-[#B8CDC7]">Respuesta táctil en dispositivos móviles</p>
              </div>
              <ToggleSwitch
                id="toggle-vibration"
                label="Activar vibración"
                checked={prefs.vibrationEnabled}
                onChange={(v) => onUpdatePrefs({ vibrationEnabled: v })}
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-3">
              <div>
                <p className="font-bold text-white">Avisos grandes</p>
                <p className="text-[11px] text-[#B8CDC7]">
                  «¡Es tu turno!», «¡Te bajaste!» (el ¡CHAN! siempre sale)
                </p>
              </div>
              <ToggleSwitch
                id="toggle-callouts"
                label="Activar avisos grandes"
                checked={prefs.showBigCallouts}
                onChange={(v) => onUpdatePrefs({ showBigCallouts: v })}
              />
            </div>
          </div>

          {/* Estilo de mesa y reversos (Figma assets) */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-black/20 p-3">
            <div>
              <span className="mb-1.5 block font-bold text-[#B8CDC7]">Paño de mesa</span>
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
                        ? 'bg-[#F5B82E] text-[#1A1204]'
                        : 'bg-white/10 text-[#B8CDC7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block font-bold text-[#B8CDC7]">Reverso cartas</span>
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
                        ? 'bg-[#F5B82E] text-[#1A1204]'
                        : 'bg-white/10 text-[#B8CDC7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              id="reset-settings-btn"
              type="button"
              onClick={onResetPrefs}
              className="text-[11px] font-semibold text-[#B8CDC7] underline decoration-white/30 underline-offset-2 hover:text-white"
            >
              Volver a lo predeterminado
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
