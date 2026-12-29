import type { DragEvent } from 'react';
import type { Card, Suit } from '@carioca/game-engine';
import clubSvg from '@assets/suits/club.svg';
import diamondSvg from '@assets/suits/diamond.svg';
import heartSvg from '@assets/suits/heart.svg';
import spadeSvg from '@assets/suits/spade.svg';
import jokerSvg from '@assets/cards/joker.svg';
import cardBackClassicSvg from '@assets/cards/card-back-classic.svg';
import cardBackGeometricSvg from '@assets/cards/card-back-geometric.svg';
import type { CardBackTheme } from '../state/useLocalGameStore.js';
import { formatCardShort, formatRank, isRedSuit } from '../utils/cardFormat.js';

const SUIT_ICON: Record<Exclude<Suit, 'JOKER'>, string> = {
  HEARTS: heartSvg,
  DIAMONDS: diamondSvg,
  CLUBS: clubSvg,
  SPADES: spadeSvg,
};

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<CardSize, { box: string; rank: string; miniSuit: string; center: string }> = {
  xs: {
    box: 'h-[54px] w-[38px] rounded-[7px] p-1',
    rank: 'text-[10px]',
    miniSuit: 'h-2.5 w-2.5',
    center: 'h-4 w-4',
  },
  sm: {
    box: 'h-[66px] w-[47px] rounded-[8px] p-1',
    rank: 'text-[11px]',
    miniSuit: 'h-3 w-3',
    center: 'h-5 w-5',
  },
  md: {
    box: 'h-[86px] w-[62px] rounded-[10px] p-1.5',
    rank: 'text-[13px]',
    miniSuit: 'h-3.5 w-3.5',
    center: 'h-7 w-7',
  },
  lg: {
    box: 'h-[98px] w-[70px] rounded-[11px] p-1.5',
    rank: 'text-[15px]',
    miniSuit: 'h-3.5 w-3.5',
    center: 'h-8 w-8',
  },
};

export interface PlayingCardProps {
  readonly card: Card;
  readonly size?: CardSize;
  readonly isSelected?: boolean;
  readonly isJustDrawn?: boolean;
  readonly isDimmed?: boolean;
  readonly draggable?: boolean;
  readonly onClick?: () => void;
  readonly onDragStartCard?: (cardId: string) => void;
  readonly className?: string;
}

export function PlayingCard({
  card,
  size = 'md',
  isSelected = false,
  isJustDrawn = false,
  isDimmed = false,
  draggable = false,
  onClick,
  onDragStartCard,
  className = '',
}: PlayingCardProps) {
  const s = SIZE_CLASSES[size];
  const isJk = card.suit === 'JOKER' || card.rank === 0;
  const red = isRedSuit(card.suit);
  const isCourt = card.rank >= 11;

  const textColor = isJk
    ? 'text-[#7C3AED]'
    : red
      ? 'text-[#D92B4B]'
      : 'text-[#1B232E]';

  const glowClass = isSelected
    ? 'card-selected-glow -translate-y-3.5 z-20'
    : isJustDrawn
      ? 'card-drawn-glow'
      : 'card-shadow';

  const handleDragStart = (e: DragEvent<HTMLButtonElement>) => {
    e.dataTransfer.setData('text/carioca-card', card.id);
    e.dataTransfer.effectAllowed = 'move';
    onDragStartCard?.(card.id);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      draggable={draggable}
      onDragStart={draggable ? handleDragStart : undefined}
      aria-label={formatCardShort(card)}
      aria-pressed={isSelected}
      className={`relative flex shrink-0 select-none flex-col justify-between border border-[#D8D2C5] bg-[#FFFDF8] text-left transition-transform duration-150 ${s.box} ${glowClass} ${
        isDimmed ? 'opacity-55' : 'hover:-translate-y-1 active:scale-[0.98]'
      } ${onClick ? 'cursor-pointer' : 'cursor-default'} ${className}`}
    >
      {/* Índice superior izquierdo (legible incluso con cartas solapadas en abanico) */}
      <div className={`flex flex-col items-center self-start leading-none ${textColor}`}>
        <span className={`font-display font-extrabold tracking-tight ${s.rank}`}>
          {formatRank(card.rank)}
        </span>
        {!isJk ? (
          <img
            src={SUIT_ICON[card.suit as Exclude<Suit, 'JOKER'>]}
            alt=""
            className={`mt-0.5 ${s.miniSuit}`}
            draggable={false}
          />
        ) : (
          <span className="mt-0.5 text-[8px] font-black uppercase tracking-wider text-[#F5B82E]">
            ★
          </span>
        )}
      </div>

      {/* Emblema central */}
      <div className="pointer-events-none flex flex-1 items-center justify-center">
        {isJk ? (
          <img src={jokerSvg} alt="Comodín" className={s.center} draggable={false} />
        ) : isCourt ? (
          <div
            className={`flex flex-col items-center justify-center rounded-md border px-1 py-0.5 ${
              red
                ? 'border-[#D92B4B]/25 bg-[#D92B4B]/8 text-[#D92B4B]'
                : 'border-[#1B232E]/20 bg-[#1B232E]/6 text-[#1B232E]'
            }`}
          >
            <span className="font-display text-xs font-black leading-none">
              {formatRank(card.rank)}
            </span>
            <img
              src={SUIT_ICON[card.suit as Exclude<Suit, 'JOKER'>]}
              alt=""
              className="mt-0.5 h-3 w-3"
              draggable={false}
            />
          </div>
        ) : (
          <img
            src={SUIT_ICON[card.suit as Exclude<Suit, 'JOKER'>]}
            alt=""
            className={s.center}
            draggable={false}
          />
        )}
      </div>
    </button>
  );
}

export interface CardBackProps {
  readonly theme: CardBackTheme;
  readonly size?: CardSize;
  readonly className?: string;
}

export function CardBack({ theme, size = 'md', className = '' }: CardBackProps) {
  const s = SIZE_CLASSES[size];
  const src = theme === 'geometric' ? cardBackGeometricSvg : cardBackClassicSvg;
  return (
    <img
      src={src}
      alt="Reverso de carta"
      draggable={false}
      className={`card-shadow shrink-0 select-none object-cover ${s.box.replace(/p-\S+/g, '')} ${className}`}
    />
  );
}
