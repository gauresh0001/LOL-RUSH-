import { EmoteId, PlayerSettings } from '../types/game';

type MusicTrack = 'none' | 'menu' | 'lobby' | 'match';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentTrack: MusicTrack = 'none';
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private unlocked = false;

  private masterVol = 0.75;
  private musicVol = 0.45;
  private sfxVol = 0.85;
  private vibrationEnabled = true;
  private lifecycleBound = false;

  public applySettings(s: PlayerSettings): void {
    this.masterVol = s.masterVolume;
    this.musicVol = s.musicVolume;
    this.sfxVol = s.sfxVolume;
    this.vibrationEnabled = s.vibration;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.02);
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicVol * 0.25, now, 0.02);
      if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.02);
    }
  }

  private bindLifecycle(): void {
    if (this.lifecycleBound || typeof document === 'undefined') return;
    this.lifecycleBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.musicTimer !== null) {
          window.clearInterval(this.musicTimer);
          this.musicTimer = null;
        }
        this.ctx.suspend().catch(() => {});
      } else {
        this.ctx.resume().catch(() => {});
        if (this.unlocked && this.currentTrack !== 'none' && this.musicTimer === null) {
          this.startLoop();
        }
      }
    });
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.musicGain.gain.value = this.musicVol * 0.25;
      this.sfxGain.gain.value = this.sfxVol;
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.bindLifecycle();
    this.unlocked = true;
    if (this.currentTrack !== 'none' && this.musicTimer === null && !document.hidden) {
      this.startLoop();
    }
  }

  public vibrate(ms: number | number[]): void {
    if (!this.vibrationEnabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }

  public setTrack(track: MusicTrack): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIdx = 0;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (track !== 'none' && this.unlocked) {
      this.startLoop();
    }
  }

  private startLoop(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    const tempoMs = this.currentTrack === 'match' ? 190 : this.currentTrack === 'lobby' ? 245 : 290;
    const menuNotes = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.7, 392.0];
    const lobbyNotes = [293.7, 370.0, 440.0, 587.3, 493.9, 440.0, 370.0, 329.6];
    const matchNotes = [329.6, 392.0, 523.2, 392.0, 440.0, 523.2, 659.3, 523.2, 293.7, 392.0, 493.9, 587.3, 523.2, 440.0, 392.0, 329.6];
    const bassNotes = [130.8, 130.8, 146.8, 146.8, 164.8, 164.8, 196.0, 146.8];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.musicVol <= 0.01 || this.masterVol <= 0.01) {
        return;
      }
      const now = this.ctx.currentTime;
      const notes = this.currentTrack === 'match' ? matchNotes : this.currentTrack === 'lobby' ? lobbyNotes : menuNotes;
      const freq = notes[this.stepIdx % notes.length];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentTrack === 'match' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + tempoMs / 1150);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + tempoMs / 1000);

      if (this.stepIdx % 2 === 0) {
        const b = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        b.type = 'sine';
        b.frequency.setValueAtTime(bassNotes[(this.stepIdx >> 1) % bassNotes.length], now);
        bg.gain.setValueAtTime(0.14, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        b.connect(bg);
        bg.connect(this.musicGain);
        b.start(now);
        b.stop(now + 0.3);
      }

      this.stepIdx += 1;
    }, tempoMs);
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume = 0.2,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, volume = 0.2, filterFreq = 800): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  public click(): void {
    this.unlock();
    this.tone('triangle', 520, 740, 0.07, 0.14);
  }

  public jump(): void {
    this.tone('sine', 240, 560, 0.14, 0.18);
  }

  public land(): void {
    this.tone('triangle', 140, 65, 0.09, 0.14);
  }

  public bump(): void {
    this.tone('square', 220, 95, 0.11, 0.15);
    this.vibrate(25);
  }

  public slap(): void {
    this.noiseBurst(0.09, 0.35, 2200);
    this.tone('triangle', 420, 120, 0.1, 0.24);
    this.vibrate(45);
  }

  public fall(): void {
    this.tone('sawtooth', 520, 140, 0.35, 0.12);
  }

  public explosion(): void {
    this.noiseBurst(0.45, 0.45, 420);
    this.tone('sawtooth', 160, 42, 0.42, 0.28);
    this.vibrate([80, 40, 120]);
  }

  public coin(): void {
    this.tone('sine', 880, 1175, 0.08, 0.18);
    this.tone('sine', 1318, 1568, 0.14, 0.16, 0.05);
  }

  public tick(): void {
    this.tone('square', 920, 780, 0.045, 0.12);
  }

  public countdownBeep(go: boolean): void {
    if (go) {
      this.tone('triangle', 523.2, 1046.5, 0.28, 0.24);
      this.tone('sine', 659.3, 1318.5, 0.28, 0.18, 0.04);
    } else {
      this.tone('triangle', 440, 440, 0.14, 0.2);
    }
  }

  public chaosAlarm(): void {
    this.tone('sawtooth', 420, 780, 0.18, 0.16);
    this.tone('sawtooth', 780, 420, 0.18, 0.16, 0.16);
    this.tone('triangle', 520, 960, 0.24, 0.18, 0.32);
    this.vibrate([50, 30, 50]);
  }

  public victory(): void {
    [523.2, 659.3, 784.0, 1046.5].forEach((f, i) => {
      this.tone('triangle', f, f * 1.02, 0.24, 0.2, i * 0.09);
    });
  }

  public defeat(): void {
    [392.0, 369.9, 349.2, 293.7].forEach((f, i) => {
      this.tone('sawtooth', f, f * 0.94, 0.22, 0.1, i * 0.14);
    });
  }

  public emote(id: EmoteId): void {
    if (id === EmoteId.LAUGH) {
      [520, 620, 560, 680].forEach((f, i) => this.tone('sine', f, f * 0.9, 0.09, 0.15, i * 0.09));
    } else if (id === EmoteId.AIR_SLAP) {
      this.slap();
    } else if (id === EmoteId.CHICKEN_DANCE) {
      [660, 660, 520, 660, 780].forEach((f, i) => this.tone('square', f, f * 1.05, 0.07, 0.12, i * 0.08));
    } else if (id === EmoteId.CELEBRATION || id === EmoteId.DANCE) {
      [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f * 1.03, 0.12, 0.14, i * 0.07));
    } else if (id === EmoteId.DRAMATIC_DEATH) {
      this.tone('sawtooth', 440, 110, 0.45, 0.14);
    } else {
      this.tone('sine', 420, 640, 0.15, 0.14);
    }
  }
}

export const soundEngine = new SoundEngine();
