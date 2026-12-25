// Procedural winter music-box & gentle chime engine (zero external audio files)

class WinterSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private muted = true;
  private stepIndex = 0;

  // Gentle music-box melody (C major 9 / F maj7 dreamy winter progression)
  private notes = [
    523.25, 659.25, 783.99, 987.77, // Cmaj7
    440.0, 523.25, 659.25, 880.0,   // Am7
    349.23, 440.0, 523.25, 698.46,  // Fmaj7
    392.0, 493.88, 587.33, 783.99,  // G6
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playBell(freq: number, duration: number, volume: number, when = 0) {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime + when;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, t);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(volume, t + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.14;

    osc.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);
    env.connect(out);

    osc.start(t);
    overtone.start(t);
    osc.stop(t + duration + 0.05);
    overtone.stop(t + duration + 0.05);
  }

  private startLoop() {
    if (this.loopTimer !== null) return;
    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const freq = this.notes[this.stepIndex % this.notes.length];
      this.stepIndex += 1;
      this.playBell(freq, 2.4, 0.08);
      if (this.stepIndex % 4 === 1) {
        this.playBell(freq * 0.5, 3.8, 0.05, 0.02);
      }
    }, 950);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean) {
    this.muted = mute;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.linearRampToValueAtTime(mute ? 0.0 : 0.42, now + 0.35);
    if (!mute) {
      this.startLoop();
    }
  }

  toggle(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlockAndPlay() {
    if (!this.muted) return;
    this.setMuted(false);
  }

  playDoorbell() {
    if (this.muted) return;
    this.ensureContext();
    this.playBell(783.99, 1.4, 0.14, 0);
    this.playBell(1046.5, 1.8, 0.12, 0.18);
  }

  playWaxSeal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.muted) {
      // Gentle chime only when unmuted or explicitly unlocked
      this.setMuted(false);
    }
    this.playBell(587.33, 1.2, 0.12, 0);
    this.playBell(880.0, 1.5, 0.1, 0.1);
    this.playBell(1174.66, 1.8, 0.09, 0.22);
  }

  playCelebration() {
    if (this.muted) return;
    this.ensureContext();
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    arp.forEach((f, i) => this.playBell(f, 1.9, 0.13, i * 0.09));
  }

  playGiftOpen() {
    if (this.muted) return;
    this.ensureContext();
    this.playBell(659.25, 1.3, 0.12, 0);
    this.playBell(987.77, 1.6, 0.12, 0.1);
    this.playBell(1318.5, 2.0, 0.11, 0.22);
  }

  playPhotoFly() {
    if (this.muted) return;
    this.ensureContext();
    this.playBell(659.25, 1.15, 0.09, 0);
    this.playBell(987.77, 1.45, 0.08, 0.09);
  }
}

export const soundscape = new WinterSoundscape();
