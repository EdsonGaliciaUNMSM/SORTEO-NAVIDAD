class FestiveChimes {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(value: boolean): void {
    this.muted = value;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(freq: number, startOffset: number, duration: number, gainPeak = 0.08): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  playJoin(): void {
    this.playTone(523.25, 0, 0.25, 0.06); // C5
    this.playTone(659.25, 0.09, 0.3, 0.06); // E5
  }

  playReveal(): void {
    // Festive warm celesta chord: G5 -> B5 -> D6 -> G6
    this.playTone(783.99, 0, 0.35, 0.07);
    this.playTone(987.77, 0.09, 0.35, 0.07);
    this.playTone(1174.66, 0.18, 0.4, 0.08);
    this.playTone(1567.98, 0.28, 0.65, 0.08);
  }

  playHide(): void {
    this.playTone(659.25, 0, 0.18, 0.05);
    this.playTone(523.25, 0.08, 0.22, 0.05);
  }

  playFinale(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx * 0.1, 0.55, 0.07);
    });
  }
}

export const festiveChimes = new FestiveChimes();
