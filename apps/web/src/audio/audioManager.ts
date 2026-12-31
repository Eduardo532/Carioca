import type { DomainEvent } from '@carioca/game-engine';

export interface AudioSettings {
  readonly sfxEnabled: boolean;
  readonly sfxVolume: number; // 0..100
  readonly musicEnabled: boolean;
  readonly musicVolume: number; // 0..100
  readonly vibrationEnabled: boolean;
}

export type SfxKind =
  | 'tap'
  | 'draw'
  | 'discard'
  | 'slotPlace'
  | 'meld'
  | 'layOff'
  | 'turnAlert'
  | 'tick'
  | 'chan'
  | 'error';

/**
 * Motor de audio y háptica desacoplado (Web Audio API sin dependencias ni archivos externos).
 * En Etapa 2 (Android Kotlin) se reemplaza 1-a-1 por SoundPool + ExoPlayer + VibrationEffect.
 */
class WebAudioManager {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicRunning = false;
  private settings: AudioSettings = {
    sfxEnabled: true,
    sfxVolume: 80,
    musicEnabled: true,
    musicVolume: 50,
    vibrationEnabled: true,
  };

  public configure(next: AudioSettings): void {
    const musicWasEnabled = this.settings.musicEnabled;
    this.settings = next;
    if (this.musicRunning && (!next.musicEnabled || next.musicVolume <= 0)) {
      this.stopMusicLoop();
    } else if (!musicWasEnabled && next.musicEnabled && this.musicRunning) {
      this.startMusicLoop();
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainScale: number,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }

    const peak = Math.max(0.001, Math.min(0.45, gainScale));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.settings.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignorar navegadores que bloquean vibrate sin gesto
      }
    }
  }

  public playSfx(kind: SfxKind): void {
    if (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0) return;
    const vol = (this.settings.sfxVolume / 100) * 0.22;

    switch (kind) {
      case 'tap':
        this.playTone(540, 0.055, 'triangle', vol * 0.55, 0, 320);
        this.vibrate(10);
        break;
      case 'draw':
        this.playTone(320, 0.09, 'sine', vol * 0.7, 0, 580);
        this.vibrate(14);
        break;
      case 'discard':
        this.playTone(230, 0.095, 'triangle', vol * 0.85, 0, 120);
        this.vibrate(18);
        break;
      case 'slotPlace':
        this.playTone(523.25, 0.08, 'sine', vol * 0.65);
        this.playTone(659.25, 0.09, 'sine', vol * 0.5, 0.045);
        this.vibrate(12);
        break;
      case 'meld':
        this.playTone(523.25, 0.14, 'triangle', vol * 0.85, 0);
        this.playTone(659.25, 0.14, 'triangle', vol * 0.85, 0.075);
        this.playTone(783.99, 0.16, 'triangle', vol * 0.9, 0.15);
        this.playTone(1046.5, 0.28, 'sine', vol * 0.95, 0.225);
        this.vibrate([25, 30, 45]);
        break;
      case 'layOff':
        this.playTone(659.25, 0.1, 'sine', vol * 0.75, 0);
        this.playTone(880, 0.14, 'sine', vol * 0.8, 0.06);
        this.vibrate(18);
        break;
      case 'turnAlert':
        this.playTone(440, 0.11, 'sine', vol * 0.6, 0);
        this.playTone(587.33, 0.16, 'sine', vol * 0.7, 0.09);
        this.vibrate([20, 40, 20]);
        break;
      case 'tick':
        this.playTone(880, 0.04, 'square', vol * 0.25);
        break;
      case 'chan':
        this.playTone(523.25, 0.13, 'triangle', vol, 0);
        this.playTone(659.25, 0.13, 'triangle', vol, 0.08);
        this.playTone(783.99, 0.15, 'triangle', vol, 0.16);
        this.playTone(987.77, 0.15, 'triangle', vol, 0.24);
        this.playTone(1046.5, 0.42, 'sine', vol * 1.1, 0.32);
        this.vibrate([40, 35, 40, 35, 90]);
        break;
      case 'error':
        this.playTone(175, 0.14, 'sawtooth', vol * 0.45, 0, 120);
        this.vibrate([30, 25, 30]);
        break;
    }
  }

  public setMusicActive(active: boolean): void {
    this.musicRunning = active;
    if (active && this.settings.musicEnabled && this.settings.musicVolume > 0) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    // Progresión cálida lounge (Cmaj7 - Am7 - Dm7 - G7) súper suave y relajada
    const chords: readonly (readonly number[])[] = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0, 523.25],
      [246.94, 293.66, 349.23, 392.0],
    ];

    const playNextChord = () => {
      if (!this.musicRunning || !this.settings.musicEnabled || this.settings.musicVolume <= 0) {
        this.stopMusicLoop();
        return;
      }
      const ctx = this.getContext();
      if (!ctx || ctx.state !== 'running') return;

      const chord = chords[this.musicStep % chords.length]!;
      this.musicStep++;
      const vol = (this.settings.musicVolume / 100) * 0.032;

      chord.forEach((freq, i) => {
        this.playTone(freq * 0.5, 1.9, 'sine', vol, i * 0.04);
      });
    };

    playNextChord();
    this.musicTimer = window.setInterval(playNextChord, 2200);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  /** Escucha DomainEvent[] del motor puro para disparar sonidos sin acoplar la UI. */
  public handleDomainEvents(events: readonly DomainEvent[], humanPlayerId: string): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'CARD_DRAWN':
          this.playSfx('draw');
          break;
        case 'CARD_DISCARDED':
          this.playSfx('discard');
          break;
        case 'PLAYER_MELDED':
          this.playSfx('meld');
          break;
        case 'CARD_LAID_OFF':
          this.playSfx('layOff');
          break;
        case 'TURN_CHANGED':
          if (ev.nextPlayerId === humanPlayerId) {
            this.playSfx('turnAlert');
          }
          break;
        case 'CHAN_DECLARED':
          this.playSfx('chan');
          break;
        case 'ACTION_CARD_PLAYED':
        case 'BLIND_STEAL_EXECUTED':
          this.playSfx('layOff');
          break;
        case 'ACTION_BLOCKED_BY_SHIELD':
          this.playSfx('meld');
          break;
        case 'TURN_SKIPPED':
          this.playSfx('error');
          break;
        default:
          break;
      }
    }
  }
}

export const audioManager = new WebAudioManager();
