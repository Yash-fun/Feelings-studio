import type { KidFeelingId } from '../types/pictureStudio';
import type { PadTapEvent, SoundPadId, VoiceEffectId } from '../types/musicRoom';
import {
  DEFAULT_VOLUME_LIMIT,
  MAX_RECORDING_SECONDS,
  SOUND_PADS,
  clampVolumeLimit,
  computeRmsFromTimeDomain,
  getVoicePlaybackRate,
} from './musicLogic';

function encodeFloatSamplesToWavBlob(samples: Float32Array, sampleRate = 22050): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Generates a gentle, cheerful musical hum WAV Blob for seeded gallery songs
 * or as a friendly fallback when a device has no physical microphone.
 */
export function createFriendlyMelodyBlob(feeling: KidFeelingId, durationSec = 4): Blob {
  const sr = 22050;
  const safeDur = Math.max(2, Math.min(8, durationSec));
  const totalSamples = Math.floor(sr * safeDur);
  const samples = new Float32Array(totalSamples);

  const scaleMap: Record<KidFeelingId, number[]> = {
    happy: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 523.25],
    sad: [392.0, 349.23, 329.63, 293.66, 329.63, 261.63],
    angry: [196.0, 220.0, 196.0, 174.61, 220.0, 196.0],
    scared: [440.0, 466.16, 440.0, 392.0, 440.0, 493.88],
  };

  const notes = scaleMap[feeling];
  const noteDur = safeDur / notes.length;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sr;
    const noteIdx = Math.min(notes.length - 1, Math.floor(t / noteDur));
    const localT = t - noteIdx * noteDur;
    const p = localT / noteDur;
    const baseFreq = notes[noteIdx];
    const wobble = feeling === 'scared' ? Math.sin(t * 14) * 14 : 0;
    const freq = baseFreq + wobble;
    const env = Math.sin(Math.PI * Math.min(1, p)) * Math.exp(-p * 0.45);
    const wave =
      Math.sin(2 * Math.PI * freq * t) * 0.55 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.2;
    samples[i] = wave * env * 0.45;
  }

  return encodeFloatSamplesToWavBlob(samples, sr);
}

export interface RecordingCallbacks {
  onLevel?: (level0to1: number) => void;
  onAutoStop?: (result: RecordingResult) => void;
}

export interface RecordingResult {
  blob: Blob;
  durationSeconds: number;
  usedFallback: boolean;
}

class MusicRoomAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volumeLimit = DEFAULT_VOLUME_LIMIT;
  private preloadedPads = new Map<SoundPadId, HTMLAudioElement>();
  private backingTimer: number | null = null;
  private backingStep = 0;
  private padSequenceTimers: number[] = [];

  // Recording state
  private mediaRecorder: MediaRecorder | null = null;
  private micStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private meterRafId = 0;
  private autoStopTimer: number | null = null;
  private recStartMs = 0;
  private fallbackRecActive = false;
  private fallbackFeeling: KidFeelingId = 'happy';
  private activeRecCallbacks: RecordingCallbacks | null = null;

  // Playback state
  private activePlaybackAudio: HTMLAudioElement | null = null;
  private activePlaybackUrl: string | null = null;
  private activeBufferSource: AudioBufferSourceNode | null = null;
  private playbackMeterRafId = 0;
  private playbackRobotOsc: OscillatorNode | null = null;

  public preloadPads(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    for (const pad of SOUND_PADS) {
      if (!this.preloadedPads.has(pad.id)) {
        try {
          const audio = new Audio(pad.soundPath);
          audio.preload = 'auto';
          this.preloadedPads.set(pad.id, audio);
        } catch {
          // Fallback to Web Audio synthesis on tap
        }
      }
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMoodBacking();
      this.stopPlayback();
    }
  }

  public setVolumeLimit(limit: number): void {
    this.volumeLimit = clampVolumeLimit(limit);
    if (this.activePlaybackAudio) {
      this.activePlaybackAudio.volume = this.volumeLimit;
    }
  }

  public getVolumeLimit(): number {
    return this.volumeLimit;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playPad(padId: SoundPadId): void {
    if (!this.enabled) return;
    this.preloadPads();
    const audio = this.preloadedPads.get(padId);
    if (audio) {
      try {
        audio.volume = this.volumeLimit;
        audio.currentTime = 0;
        const promise = audio.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => this.playPadFallbackSynth(padId));
        }
        return;
      } catch {
        // Fallback below
      }
    }
    this.playPadFallbackSynth(padId);
  }

  private playPadFallbackSynth(padId: SoundPadId): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const vol = this.volumeLimit * 0.35;

      if (padId === 'cat') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.linearRampToValueAtTime(840, now + 0.16);
        osc.frequency.linearRampToValueAtTime(460, now + 0.42);
      } else if (padId === 'dog') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
      } else if (padId === 'drum') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.2);
      } else if (padId === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.5, now);
      } else if (padId === 'piano') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.1);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      // Quiet fallback
    }
  }

  public startMoodBacking(feeling: KidFeelingId): void {
    this.stopMoodBacking();
    if (!this.enabled) return;

    const ctx = this.ensureCtx();
    if (!ctx) return;

    this.backingStep = 0;

    const triggerNote = () => {
      if (!this.enabled) {
        this.stopMoodBacking();
        return;
      }
      const c = this.ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const vol = this.volumeLimit * 0.16;

      try {
        if (feeling === 'happy') {
          // Fast & bright bouncy chime arpeggio
          const notes = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
          const freq = notes[this.backingStep % notes.length];
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(now);
          osc.stop(now + 0.28);
        } else if (feeling === 'sad') {
          // Slow & soft gentle low sine chord
          const notes = [261.63, 293.66, 220.0, 246.94];
          const freq = notes[this.backingStep % notes.length];
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol * 0.85, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(now);
          osc.stop(now + 0.92);
        } else if (feeling === 'angry') {
          // Steady rhythmic safe drum beats
          const pattern = [150, 110, 150, 95];
          const startFreq = pattern[this.backingStep % pattern.length];
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(startFreq, now);
          osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol * 1.35, now + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(now);
          osc.stop(now + 0.26);
        } else {
          // Scared: gentle wobbling notes with soft LFO vibrato
          const notes = [392.0, 415.3, 392.0, 349.23];
          const freq = notes[this.backingStep % notes.length];
          const osc = c.createOscillator();
          const lfo = c.createOscillator();
          const lfoGain = c.createGain();
          const gain = c.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          lfo.frequency.setValueAtTime(6.5, now);
          lfoGain.gain.setValueAtTime(11, now);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);

          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol * 0.85, now + 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

          osc.connect(gain);
          gain.connect(c.destination);
          lfo.start(now);
          osc.start(now);
          lfo.stop(now + 0.58);
          osc.stop(now + 0.58);
        }
      } catch {
        // Quiet fallback
      }

      this.backingStep += 1;
    };

    const intervalMs =
      feeling === 'happy' ? 320 : feeling === 'angry' ? 420 : feeling === 'scared' ? 620 : 950;

    triggerNote();
    this.backingTimer = window.setInterval(triggerNote, intervalMs);
  }

  public stopMoodBacking(): void {
    if (this.backingTimer !== null) {
      window.clearInterval(this.backingTimer);
      this.backingTimer = null;
    }
  }

  public playPadSequence(events: PadTapEvent[], onTap?: (padId: SoundPadId) => void): void {
    this.stopPadSequence();
    if (!events.length) return;
    for (const ev of events) {
      const id = window.setTimeout(() => {
        this.playPad(ev.padId);
        onTap?.(ev.padId);
      }, ev.offsetMs);
      this.padSequenceTimers.push(id);
    }
  }

  public stopPadSequence(): void {
    for (const id of this.padSequenceTimers) {
      window.clearTimeout(id);
    }
    this.padSequenceTimers = [];
  }

  /**
   * Therapist pre-session microphone check so permission prompts happen before the child starts.
   */
  public async requestMicPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return 'unsupported';
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }

  /**
   * Starts real MediaRecorder + Web Audio AnalyserNode live volume meter.
   * Falls back cleanly to a friendly simulated sing-along wave if no microphone is present.
   */
  public async startRecording(
    feeling: KidFeelingId,
    callbacks: RecordingCallbacks = {}
  ): Promise<{ mode: 'mic' | 'fallback' }> {
    this.stopPlayback();
    this.cleanupRecordingHandles();
    this.fallbackFeeling = feeling;
    this.activeRecCallbacks = callbacks;
    this.recStartMs = performance.now();

    const canRecord =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (canRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.micStream = stream;
        this.recordedChunks = [];

        const recorder = new MediaRecorder(stream);
        this.mediaRecorder = recorder;
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            this.recordedChunks.push(e.data);
          }
        };
        recorder.start(150);

        // Step 3: Live Web Audio visual volume meter
        const ctx = this.ensureCtx();
        if (ctx) {
          try {
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            const data = new Uint8Array(analyser.fftSize);

            const sampleLoop = () => {
              if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') return;
              analyser.getByteTimeDomainData(data);
              const rms = computeRmsFromTimeDomain(data);
              callbacks.onLevel?.(rms);
              this.meterRafId = window.requestAnimationFrame(sampleLoop);
            };
            this.meterRafId = window.requestAnimationFrame(sampleLoop);
          } catch {
            // If analyser fails, keep recording smoothly
          }
        }

        // Enforce 60-second time limit so files stay small
        this.autoStopTimer = window.setTimeout(async () => {
          const result = await this.stopRecording();
          if (result) {
            callbacks.onAutoStop?.(result);
          }
        }, MAX_RECORDING_SECONDS * 1000);

        return { mode: 'mic' };
      } catch {
        // Friendly fallback below — never show an error to the child!
      }
    }

    // Friendly fallback mode (no microphone device or permission declined)
    this.fallbackRecActive = true;
    const startTs = performance.now();
    const fallbackMeterLoop = () => {
      if (!this.fallbackRecActive) return;
      const elapsed = (performance.now() - startTs) / 1000;
      const pulse = 0.25 + Math.abs(Math.sin(elapsed * 5.2)) * 0.55;
      callbacks.onLevel?.(pulse);
      this.meterRafId = window.requestAnimationFrame(fallbackMeterLoop);
    };
    this.meterRafId = window.requestAnimationFrame(fallbackMeterLoop);

    this.autoStopTimer = window.setTimeout(async () => {
      const result = await this.stopRecording();
      if (result) {
        callbacks.onAutoStop?.(result);
      }
    }, MAX_RECORDING_SECONDS * 1000);

    return { mode: 'fallback' };
  }

  public async stopRecording(): Promise<RecordingResult | null> {
    if (this.autoStopTimer !== null) {
      window.clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.meterRafId) {
      window.cancelAnimationFrame(this.meterRafId);
      this.meterRafId = 0;
    }
    this.activeRecCallbacks?.onLevel?.(0);

    const elapsedSec = Math.max(
      1,
      Math.min(MAX_RECORDING_SECONDS, Math.round((performance.now() - this.recStartMs) / 1000))
    );

    if (this.fallbackRecActive) {
      this.fallbackRecActive = false;
      const blob = createFriendlyMelodyBlob(this.fallbackFeeling, Math.max(3, Math.min(6, elapsedSec)));
      return { blob, durationSeconds: elapsedSec, usedFallback: true };
    }

    const recorder = this.mediaRecorder;
    if (!recorder) return null;

    return new Promise<RecordingResult | null>((resolve) => {
      const finalize = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob =
          this.recordedChunks.length > 0
            ? new Blob(this.recordedChunks, { type: mimeType })
            : createFriendlyMelodyBlob(this.fallbackFeeling, 3);
        this.cleanupRecordingHandles();
        resolve({
          blob,
          durationSeconds: elapsedSec,
          usedFallback: this.recordedChunks.length === 0,
        });
      };

      if (recorder.state === 'inactive') {
        finalize();
        return;
      }

      recorder.onstop = finalize;
      try {
        recorder.stop();
      } catch {
        finalize();
      }
    });
  }

  private cleanupRecordingHandles(): void {
    if (this.autoStopTimer !== null) {
      window.clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.meterRafId) {
      window.cancelAnimationFrame(this.meterRafId);
      this.meterRafId = 0;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.fallbackRecActive = false;
  }

  /**
   * Replays a recorded Blob with voice changer effects:
   * - Normal: playbackRate 1.0
   * - Mouse: playbackRate 1.5
   * - Giant: playbackRate 0.7
   * - Robot: decoded Web Audio ring-modulation effect (falls back cleanly to HTMLAudio playbackRate 0.96)
   */
  public async playRecordingBlob(
    blob: Blob,
    voiceEffect: VoiceEffectId,
    callbacks: { onLevel?: (level0to1: number) => void; onEnded?: () => void } = {}
  ): Promise<void> {
    this.stopPlayback();
    if (!this.enabled) {
      callbacks.onEnded?.();
      return;
    }

    const playbackRate = getVoicePlaybackRate(voiceEffect);

    // Try Web Audio decoded playback first so Robot ring-mod + AnalyserNode dance energy work cleanly!
    const ctx = this.ensureCtx();
    if (ctx) {
      try {
        const arrBuf = await blob.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrBuf.slice(0));
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = playbackRate;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const masterGain = ctx.createGain();
        masterGain.gain.value = this.volumeLimit;

        if (voiceEffect === 'robot') {
          // Gentle fun robotic ring-modulator (AM tremolo at 46 Hz)
          const modGain = ctx.createGain();
          modGain.gain.value = 0.55;
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 46;
          const oscDepth = ctx.createGain();
          oscDepth.gain.value = 0.45;
          osc.connect(oscDepth);
          oscDepth.connect(modGain.gain);
          source.connect(modGain);
          modGain.connect(analyser);
          osc.start();
          this.playbackRobotOsc = osc;
        } else {
          source.connect(analyser);
        }

        analyser.connect(masterGain);
        masterGain.connect(ctx.destination);

        this.activeBufferSource = source;
        const data = new Uint8Array(analyser.fftSize);
        let active = true;

        const meterLoop = () => {
          if (!active) return;
          analyser.getByteTimeDomainData(data);
          callbacks.onLevel?.(computeRmsFromTimeDomain(data));
          this.playbackMeterRafId = window.requestAnimationFrame(meterLoop);
        };
        this.playbackMeterRafId = window.requestAnimationFrame(meterLoop);

        source.onended = () => {
          active = false;
          if (this.playbackMeterRafId) {
            window.cancelAnimationFrame(this.playbackMeterRafId);
            this.playbackMeterRafId = 0;
          }
          if (this.playbackRobotOsc) {
            try {
              this.playbackRobotOsc.stop();
            } catch {
              // Ignore
            }
            this.playbackRobotOsc = null;
          }
          this.activeBufferSource = null;
          callbacks.onLevel?.(0);
          callbacks.onEnded?.();
        };

        source.start(0);
        return;
      } catch {
        // Fallback to HTMLAudioElement below (handles codecs decodeAudioData may skip)
      }
    }

    // Simple HTMLAudioElement fallback (Step 4: audio.playbackRate = 1.5 / 0.7)
    try {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = this.volumeLimit;
      audio.playbackRate = playbackRate;
      this.activePlaybackUrl = url;
      this.activePlaybackAudio = audio;

      const startTs = performance.now();
      let active = true;
      const pulseLoop = () => {
        if (!active) return;
        const t = (performance.now() - startTs) / 1000;
        callbacks.onLevel?.(0.3 + Math.abs(Math.sin(t * 7)) * 0.45);
        this.playbackMeterRafId = window.requestAnimationFrame(pulseLoop);
      };
      this.playbackMeterRafId = window.requestAnimationFrame(pulseLoop);

      audio.onended = () => {
        active = false;
        this.stopPlayback();
        callbacks.onLevel?.(0);
        callbacks.onEnded?.();
      };
      audio.onerror = () => {
        active = false;
        this.stopPlayback();
        callbacks.onLevel?.(0);
        callbacks.onEnded?.();
      };
      await audio.play();
    } catch {
      callbacks.onLevel?.(0);
      callbacks.onEnded?.();
    }
  }

  public stopPlayback(): void {
    if (this.playbackMeterRafId) {
      window.cancelAnimationFrame(this.playbackMeterRafId);
      this.playbackMeterRafId = 0;
    }
    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.onended = null;
        this.activeBufferSource.stop();
      } catch {
        // Ignore
      }
      this.activeBufferSource = null;
    }
    if (this.playbackRobotOsc) {
      try {
        this.playbackRobotOsc.stop();
      } catch {
        // Ignore
      }
      this.playbackRobotOsc = null;
    }
    if (this.activePlaybackAudio) {
      try {
        this.activePlaybackAudio.pause();
        this.activePlaybackAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activePlaybackAudio = null;
    }
    if (this.activePlaybackUrl) {
      URL.revokeObjectURL(this.activePlaybackUrl);
      this.activePlaybackUrl = null;
    }
  }

  public stopAll(): void {
    this.stopMoodBacking();
    this.stopPadSequence();
    this.stopPlayback();
    this.cleanupRecordingHandles();
  }
}

export const musicEngine = new MusicRoomAudioEngine();
