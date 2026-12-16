import type { MoodSoundId } from '../types/studio';

class StudioSoundEngine {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playShutterClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public startMoodLoop(mood: MoodSoundId): void {
    this.stopMoodLoop();
    if (mood === 'none') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.step = 0;

    const patterns: Record<
      Exclude<MoodSoundId, 'none'>,
      { notes: number[]; wave: OscillatorType; tempoMs: number; gain: number; decay: number }
    > = {
      marimba: {
        notes: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33],
        wave: 'sine',
        tempoMs: 280,
        gain: 0.1,
        decay: 0.22,
      },
      'rainy-piano': {
        notes: [329.63, 392.0, 293.66, 261.63, 293.66, 329.63],
        wave: 'triangle',
        tempoMs: 560,
        gain: 0.08,
        decay: 0.48,
      },
      'drum-stomp': {
        notes: [130.81, 146.83, 110.0, 146.83, 130.81, 98.0],
        wave: 'sawtooth',
        tempoMs: 320,
        gain: 0.06,
        decay: 0.18,
      },
      'quiet-tiptoe': {
        notes: [440, 493.88, 523.25, 493.88, 440, 392.0],
        wave: 'sine',
        tempoMs: 420,
        gain: 0.06,
        decay: 0.16,
      },
    };

    const spec = patterns[mood];

    const triggerNote = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = spec.notes[this.step % spec.notes.length];
      this.step += 1;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = spec.wave;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(spec.gain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + spec.decay);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + spec.decay + 0.02);
    };

    triggerNote();
    this.intervalId = window.setInterval(triggerNote, spec.tempoMs);
  }

  public stopMoodLoop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const soundEngine = new StudioSoundEngine();
