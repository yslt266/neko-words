// Lightweight Web Audio API sound effect synthesizer (zero external dependencies, 100% offline)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = window.localStorage.getItem('neko_words_sfx_muted') === '1';
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('neko_words_sfx_muted', next ? '1' : '0');
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    this.tone(680, 0.055, 'triangle', 0.06, 0, 520);
  }

  playSoftTap(): void {
    this.tone(540, 0.045, 'sine', 0.05, 0, 620);
  }

  playGuessCorrect(): void {
    this.tone(587.33, 0.14, 'triangle', 0.09, 0);      // D5
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.08);   // G5
    this.tone(1174.66, 0.28, 'sine', 0.09, 0.16);      // D6
  }

  playGuessWrong(): void {
    this.tone(330, 0.12, 'sine', 0.06, 0, 270);
    this.tone(260, 0.18, 'sine', 0.05, 0.1, 220);
  }

  playCaughtPeek(): void {
    // Playful detective "Aha!" alert
    this.tone(880, 0.09, 'triangle', 0.09, 0, 1046);
    this.tone(659.25, 0.11, 'triangle', 0.08, 0.1);
    this.tone(987.77, 0.18, 'sine', 0.09, 0.2);
  }

  playAffectionUp(): void {
    this.tone(659.25, 0.14, 'sine', 0.08, 0);
    this.tone(880, 0.16, 'sine', 0.08, 0.09);
    this.tone(1046.5, 0.24, 'triangle', 0.09, 0.18);
    this.tone(1318.5, 0.32, 'sine', 0.08, 0.27);
  }

  playBuyItem(): void {
    this.tone(740, 0.1, 'triangle', 0.08, 0);
    this.tone(987.77, 0.22, 'sine', 0.09, 0.08);
  }

  playCelebration(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
    notes.forEach((f, idx) => {
      this.tone(f, idx === notes.length - 1 ? 0.55 : 0.18, idx % 2 === 0 ? 'triangle' : 'sine', 0.09, idx * 0.085);
    });
  }
}

export const sfx = new SoundEngine();
