import { useState } from 'react';
import {
  CLASSIC_CONTRACTS,
  TURBO_CONTRACTS,
  type GameMode,
} from '@carioca/game-engine';
import heartSvg from '@assets/suits/heart.svg';
import spadeSvg from '@assets/suits/spade.svg';
import jokerSvg from '@assets/cards/joker.svg';
import cardBackClassicSvg from '@assets/cards/card-back-classic.svg';

export function App() {
  const [mode, setMode] = useState<GameMode>('CLASSIC');
  const contracts = mode === 'CLASSIC' ? CLASSIC_CONTRACTS : TURBO_CONTRACTS;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col gap-5 px-4 py-6">
      <header className="flex flex-col items-center gap-2 text-center">
        <div className="flex items-center justify-center gap-2">
          <div className="flex h-16 w-12 -rotate-6 flex-col items-center justify-between rounded-[10px] border border-[#D8D2C5] bg-[#FFFDF8] p-1.5 text-[#D92B4B] shadow-lg">
            <span className="self-start text-xs font-extrabold leading-none">A</span>
            <img src={heartSvg} alt="Corazón" className="h-6 w-6" />
          </div>
          <div className="z-10 flex h-18 w-13 flex-col items-center justify-between rounded-[10px] border border-[#D8D2C5] bg-[#FFFDF8] p-1.5 text-[#8B3DFF] shadow-xl">
            <span className="self-start text-[10px] font-extrabold leading-none">JK</span>
            <img src={jokerSvg} alt="Comodín" className="h-8 w-8" />
          </div>
          <div className="flex h-16 w-12 rotate-6 flex-col items-center justify-between rounded-[10px] border border-[#D8D2C5] bg-[#FFFDF8] p-1.5 text-[#1B232E] shadow-lg">
            <span className="self-start text-xs font-extrabold leading-none">K</span>
            <img src={spadeSvg} alt="Pica" className="h-6 w-6" />
          </div>
          <img
            src={cardBackClassicSvg}
            alt="Reverso clásico"
            className="h-16 w-12 rotate-12 rounded-[10px] shadow-lg"
          />
        </div>

        <h1 className="mt-2 text-3xl font-black tracking-tight text-[#F7F4EC]">CARIOCA</h1>
        <p className="text-xs text-[#B8CDC7]">
          Fase 0 lista · Motor portable a Kotlin + Assets Figma + Wi-Fi / Bluetooth local
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-[#081C18]/80 p-4 shadow-xl backdrop-blur">
        <div className="mb-3 flex gap-2 rounded-full bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setMode('CLASSIC')}
            className={`flex-1 rounded-full py-2 text-sm font-bold transition ${
              mode === 'CLASSIC'
                ? 'bg-[#F5B82E] text-[#1A1204]'
                : 'text-[#B8CDC7] hover:text-white'
            }`}
          >
            Clásico ({CLASSIC_CONTRACTS.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('TURBO')}
            className={`flex-1 rounded-full py-2 text-sm font-bold transition ${
              mode === 'TURBO'
                ? 'bg-[#F97316] text-white'
                : 'text-[#B8CDC7] hover:text-white'
            }`}
          >
            Turbo ({TURBO_CONTRACTS.length})
          </button>
        </div>

        <ul className="space-y-1.5 text-sm">
          {contracts.map((contract) => (
            <li
              key={contract.id}
              className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2"
            >
              <span className="font-semibold">
                R{contract.roundNumber}. {contract.label}
              </span>
              <span className="text-xs text-[#B8CDC7]">
                {contract.cardsPerPlayer} cartas {!contract.allowJokers ? '· sin comodín' : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
