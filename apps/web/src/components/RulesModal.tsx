import { useState } from 'react';
import { CLASSIC_CONTRACTS, TURBO_CONTRACTS, type GameMode } from '@carioca/game-engine';
import descargaSvg from '@assets/turbo/descarga.svg';
import atracoSvg from '@assets/turbo/atraco.svg';
import intercambioSvg from '@assets/turbo/intercambio.svg';
import escudoSvg from '@assets/turbo/escudo.svg';
import reversaSvg from '@assets/turbo/reversa.svg';
import bombaSvg from '@assets/turbo/bomba.svg';
import visionSvg from '@assets/turbo/vision.svg';
import cambiazoSvg from '@assets/turbo/cambiazo.svg';
import remezonSvg from '@assets/turbo/remezon.svg';

const TURBO_ACTIONS_GUIDE = [
  { name: 'Descarga', icon: descargaSvg, desc: 'El siguiente jugador pierde su turno.', blockable: true },
  { name: 'Atraco', icon: atracoSvg, desc: 'Eliges 1 carta boca abajo de un rival; él saca otra del mazo.', blockable: true },
  { name: 'Intercambio', icon: intercambioSvg, desc: 'Cambia 1 carta al azar tuya por 1 al azar de otro jugador.', blockable: true },
  { name: 'Escudo', icon: escudoSvg, desc: 'Bloquea el próximo ataque (Descarga, Atraco, Intercambio o Bomba).', blockable: false },
  { name: 'Reversa', icon: reversaSvg, desc: 'Invierte el sentido de los turnos.', blockable: false },
  { name: 'Bomba', icon: bombaSvg, desc: 'Otro jugador bota 3 cartas al azar al pozo y saca 3 nuevas.', blockable: true },
  { name: 'Visión', icon: visionSvg, desc: 'Mira las próximas 3 cartas del mazo. Jugable antes de robar.', blockable: false },
  { name: 'Cambiazo', icon: cambiazoSvg, desc: 'Botas 3 cartas elegidas de tu mano y sacas 3 del mazo.', blockable: false },
  { name: 'Remezón', icon: remezonSvg, desc: 'El pozo entero se revuelve de vuelta dentro del mazo.', blockable: false },
] as const;

export interface RulesModalProps {
  readonly isOpen: boolean;
  readonly initialMode?: GameMode;
  readonly onClose: () => void;
}

export function RulesModal({ isOpen, initialMode = 'CLASSIC', onClose }: RulesModalProps) {
  const [tab, setTab] = useState<GameMode>(initialMode);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reglas del Carioca"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
    >
      <div className="flex max-h-[86dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0E2D28] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-4 py-3">
          <h2 className="font-display text-lg font-black text-[#F7F4EC]">Reglas del Carioca</h2>
          <button
            id="close-rules-btn"
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
          >
            Cerrar
          </button>
        </div>

        <div className="border-b border-white/10 px-4 py-2.5">
          <div className="flex gap-1.5 rounded-full bg-black/30 p-1">
            <button
              id="rules-tab-classic"
              type="button"
              onClick={() => setTab('CLASSIC')}
              className={`flex-1 rounded-full py-1.5 text-xs font-extrabold transition ${
                tab === 'CLASSIC'
                  ? 'bg-[#F5B82E] text-[#1A1204]'
                  : 'text-[#B8CDC7] hover:text-white'
              }`}
            >
              Clásico (10 rondas)
            </button>
            <button
              id="rules-tab-turbo"
              type="button"
              onClick={() => setTab('TURBO')}
              className={`flex-1 rounded-full py-1.5 text-xs font-extrabold transition ${
                tab === 'TURBO'
                  ? 'bg-[#F97316] text-white'
                  : 'text-[#B8CDC7] hover:text-white'
              }`}
            >
              Turbo ⚡ (9 rondas)
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-xs leading-relaxed text-[#E2ECE8]">
          {tab === 'CLASSIC' ? (
            <>
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-black/20 p-3">
                <h3 className="font-display text-sm font-black text-[#F5B82E]">
                  Cómo funciona un turno
                </h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    <strong>Roba 1 carta</strong> del mazo o la superior del pozo (no hay compra
                    fuera de turno).
                  </li>
                  <li>
                    <strong>Bájate</strong> cumpliendo el contrato exacto (prohibido en la primera
                    vuelta). Las cartas sobrantes se agregan desde tu próximo turno.
                  </li>
                  <li>
                    <strong>Agrega</strong> cartas a cualquier juego en mesa una vez bajado (desde
                    el turno siguiente).
                  </li>
                  <li>
                    <strong>Bota 1 carta</strong> al pozo (también puede ser comodín). Quien queda
                    sin cartas hace <strong>¡CHAN!</strong> y suma 0 puntos.
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5 rounded-xl border border-white/10 bg-black/20 p-3">
                <h3 className="font-display text-sm font-black text-[#2DD4BF]">
                  Tríos, Escalas y Comodines
                </h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    <strong>Trío:</strong> 3 o más del mismo número, cualquier pinta. No vale bajar
                    dos tríos del mismo número.
                  </li>
                  <li>
                    <strong>Escala:</strong> 4 o más consecutivas de la misma pinta. Puede dar la
                    vuelta (<code>Q-K-A-2</code>).
                  </li>
                  <li>
                    <strong>Comodines:</strong> máximo <strong>1 por juego</strong> (al bajar y al
                    agregar) y máximo <strong>2 en total</strong> al bajarse. Rondas 9 y 10 van sin
                    comodines (13 cartas).
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display mb-1.5 text-sm font-black text-[#F5B82E]">
                  Los 10 contratos
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {CLASSIC_CONTRACTS.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-white/8 bg-white/5 px-2.5 py-1.5"
                    >
                      <span className="font-extrabold text-[#F5B82E]">R{c.roundNumber}.</span>{' '}
                      <span className="font-semibold text-white">{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <h3 className="font-display mb-1 text-sm font-black text-[#F5B82E]">
                  Puntaje Clásico (gana el menor)
                </h3>
                <p className="text-[#B8CDC7]">
                  Ganador de ronda: <strong className="text-[#4ADE80]">0</strong> · Cartas 2–10:{' '}
                  <strong className="text-white">valor</strong> · J / Q / K:{' '}
                  <strong className="text-white">10</strong> · As:{' '}
                  <strong className="text-white">20</strong> · Comodín:{' '}
                  <strong className="text-white">30</strong>.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5 rounded-xl border border-[#F97316]/35 bg-[#F97316]/10 p-3">
                <h3 className="font-display text-sm font-black text-[#F97316]">
                  Qué cambia en Turbo ⚡ (Fase 5)
                </h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    Se reparten <strong>11 cartas</strong> (configurable 9–12) y partes con{' '}
                    <strong>1 carta de acción</strong> (máx. 2 en mano; +1 al bajarte).
                  </li>
                  <li>
                    <strong>Robo ciego:</strong> roba 1 carta al azar a otro jugador (él repone del
                    mazo). Máx. 3 por ronda y no al mismo rival dos turnos seguidos.
                  </li>
                  <li>
                    <strong>Puntaje Turbo:</strong> As = <strong>15</strong>, Comodín ={' '}
                    <strong>25</strong> (el resto igual).
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display mb-1.5 text-sm font-black text-[#F5B82E]">
                  9 Contratos Turbo
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {TURBO_CONTRACTS.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-white/8 bg-white/5 px-2.5 py-1.5"
                    >
                      <span className="font-extrabold text-[#F97316]">R{c.roundNumber}.</span>{' '}
                      <span className="font-semibold text-white">{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display mb-1.5 text-sm font-black text-[#2DD4BF]">
                  Las 9 cartas de acción
                </h3>
                <div className="space-y-1.5">
                  {TURBO_ACTIONS_GUIDE.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/22 p-2"
                    >
                      <img src={item.icon} alt="" className="mt-0.5 h-7 w-7 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-white">{item.name}</span>
                          {item.blockable && (
                            <span className="rounded-full bg-[#2DD4BF]/15 px-1.5 py-0.2 text-[9px] font-bold text-[#2DD4BF]">
                              Bloqueable
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#B8CDC7]">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
