import type { ActionCardType } from '@carioca/game-engine';
import atracoSvg from '@assets/turbo/atraco.svg';
import bombaSvg from '@assets/turbo/bomba.svg';
import cambiazoSvg from '@assets/turbo/cambiazo.svg';
import descargaSvg from '@assets/turbo/descarga.svg';
import escudoSvg from '@assets/turbo/escudo.svg';
import intercambioSvg from '@assets/turbo/intercambio.svg';
import remezonSvg from '@assets/turbo/remezon.svg';
import reversaSvg from '@assets/turbo/reversa.svg';
import visionSvg from '@assets/turbo/vision.svg';

export interface TurboActionMeta {
  readonly type: ActionCardType;
  readonly label: string;
  readonly shortDesc: string;
  readonly icon: string;
  readonly needsTarget: boolean;
  readonly needsCardIndex: boolean;
  readonly needsDiscard3: boolean;
  readonly playableBeforeDraw: boolean;
  readonly blockableByShield: boolean;
}

export const TURBO_ACTION_META: Record<ActionCardType, TurboActionMeta> = {
  DESCARGA: {
    type: 'DESCARGA',
    label: 'Descarga',
    shortDesc: 'El siguiente jugador pierde su turno.',
    icon: descargaSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: true,
  },
  ATRACO: {
    type: 'ATRACO',
    label: 'Atraco',
    shortDesc: 'Elige una carta boca abajo de un rival; él saca otra del mazo.',
    icon: atracoSvg,
    needsTarget: true,
    needsCardIndex: true,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: true,
  },
  INTERCAMBIO: {
    type: 'INTERCAMBIO',
    label: 'Intercambio',
    shortDesc: 'Cambia una carta al azar tuya por una al azar de otro jugador.',
    icon: intercambioSvg,
    needsTarget: true,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: true,
  },
  ESCUDO: {
    type: 'ESCUDO',
    label: 'Escudo',
    shortDesc: 'Bloquea el próximo ataque que recibas.',
    icon: escudoSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: false,
  },
  REVERSA: {
    type: 'REVERSA',
    label: 'Reversa',
    shortDesc: 'Invierte el sentido de los turnos.',
    icon: reversaSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: false,
  },
  BOMBA: {
    type: 'BOMBA',
    label: 'Bomba',
    shortDesc: 'Un rival bota 3 cartas al azar y saca 3 nuevas del mazo.',
    icon: bombaSvg,
    needsTarget: true,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: true,
  },
  VISION: {
    type: 'VISION',
    label: 'Visión',
    shortDesc: 'Mira en privado las próximas 3 cartas del mazo (jugable antes de robar).',
    icon: visionSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: true,
    blockableByShield: false,
  },
  CAMBIAZO: {
    type: 'CAMBIAZO',
    label: 'Cambiazo',
    shortDesc: 'Bota 3 cartas elegidas de tu mano y saca 3 nuevas del mazo.',
    icon: cambiazoSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: true,
    playableBeforeDraw: false,
    blockableByShield: false,
  },
  REMEZON: {
    type: 'REMEZON',
    label: 'Remezón',
    shortDesc: 'El pozo entero se revuelve de vuelta en el mazo.',
    icon: remezonSvg,
    needsTarget: false,
    needsCardIndex: false,
    needsDiscard3: false,
    playableBeforeDraw: false,
    blockableByShield: false,
  },
};
