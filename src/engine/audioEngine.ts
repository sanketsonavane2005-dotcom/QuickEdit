import type { AudioTrackAsset, TimelineClip } from '../types/editor';

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private previewTimer: number | null = null;
  private activeNodes: AudioNode[] = [];
  private htmlAudioMap = new Map<string, HTMLAudioElement>();
  private lastBeatIndex = -1;
  private previewingId: string | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public stopAll() {
    if (this.previewTimer !== null) {
      window.clearInterval(this.previewTimer);
      this.previewTimer = null;
    }
    this.previewingId = null;
    this.lastBeatIndex = -1;
    this.activeNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeNodes = [];
    this.htmlAudioMap.forEach((el) => {
      if (!el.paused) el.pause();
    });
  }

  public getPreviewingId(): string | null {
    return this.previewingId;
  }

  /**
   * Synthesize a realistic 1-beat musical pulse based on style and beat index
   */
  public triggerSynthStep(
    style: NonNullable<AudioTrackAsset['synthStyle']>,
    stepIndex: number,
    volume = 0.6
  ) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.001, Math.min(1, volume)), now);
    master.connect(ctx.destination);

    const stepInBar = stepIndex % 8;

    // Kick on 0, 4 (or 0, 3, 4 for phonk)
    const isKick =
      style === 'phonk'
        ? stepInBar === 0 || stepInBar === 3 || stepInBar === 4
        : stepInBar === 0 || stepInBar === 4;

    if (isKick) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = style === 'phonk' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(style === 'phonk' ? 140 : 115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      g.gain.setValueAtTime(0.85, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Snare / Clap on 2, 6
    if (stepInBar === 2 || stepInBar === 6) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.11);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = style === 'lofi' || style === 'chai' ? 750 : 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(style === 'phonk' ? 0.55 : 0.35, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(g);
      g.connect(master);
      noise.start(now);
    }

    // Hi-hat on odd steps
    if (stepInBar % 2 === 1 || style === 'reels') {
      const bufferSize = Math.floor(ctx.sampleRate * 0.04);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
      }
      const hat = ctx.createBufferSource();
      hat.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      hat.connect(hp);
      hp.connect(g);
      g.connect(master);
      hat.start(now);
    }

    // Melodic / Bass note on 0, 2, 4, 6
    if (stepInBar % 2 === 0) {
      const scales: Record<NonNullable<AudioTrackAsset['synthStyle']>, number[]> = {
        phonk: [65.41, 65.41, 77.78, 87.31], // C2, Eb2, F2
        reels: [130.81, 164.81, 196.0, 146.83], // C3, E3, G3, D3
        lofi: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        cinematic: [98.0, 116.54, 130.81, 146.83], // G2 minor
        chai: [220.0, 261.63, 329.63, 392.0], // Am7
      };
      const notes = scales[style];
      const freq = notes[Math.floor(stepIndex / 2) % notes.length];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = style === 'phonk' || style === 'cinematic' ? 'sawtooth' : 'sine';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = style === 'phonk' ? 420 : style === 'chai' ? 950 : 1200;

      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public togglePreviewTrack(track: AudioTrackAsset, onStateChange?: () => void) {
    if (this.previewingId === track.id) {
      this.stopAll();
      onStateChange?.();
      return;
    }
    this.stopAll();
    this.previewingId = track.id;

    if (track.src) {
      let audio = this.htmlAudioMap.get(track.id);
      if (!audio) {
        audio = new Audio(track.src);
        this.htmlAudioMap.set(track.id, audio);
      }
      audio.currentTime = 0;
      audio.volume = 0.7;
      audio.play().catch(() => {});
      audio.onended = () => {
        this.previewingId = null;
        onStateChange?.();
      };
    } else if (track.synthStyle) {
      let step = 0;
      const stepMs = (60 / track.bpm / 2) * 1000;
      this.triggerSynthStep(track.synthStyle, step++, 0.55);
      this.previewTimer = window.setInterval(() => {
        if (this.previewingId !== track.id) return;
        this.triggerSynthStep(track.synthStyle!, step++, 0.55);
      }, stepMs);
    }
    onStateChange?.();
  }

  /**
   * Called on every animation tick during timeline playback
   */
  public syncTimelinePlayback(clips: TimelineClip[], currentTime: number, isPlaying: boolean) {
    const audioClips = clips.filter((c) => c.kind === 'audio');

    if (!isPlaying) {
      this.lastBeatIndex = -1;
      this.htmlAudioMap.forEach((el) => {
        if (!el.paused) el.pause();
      });
      return;
    }

    for (const clip of audioClips) {
      const inRange = currentTime >= clip.startTime && currentTime <= clip.startTime + clip.duration;
      const localTime = currentTime - clip.startTime;

      // Compute fade-in / fade-out envelope
      let vol = clip.audioVolume ?? 0.8;
      const fadeIn = clip.fadeIn ?? 0;
      const fadeOut = clip.fadeOut ?? 0;
      if (fadeIn > 0 && localTime < fadeIn) {
        vol *= Math.max(0, localTime / fadeIn);
      }
      if (fadeOut > 0 && clip.duration - localTime < fadeOut) {
        vol *= Math.max(0, (clip.duration - localTime) / fadeOut);
      }

      if (clip.src) {
        let el = this.htmlAudioMap.get(clip.id);
        if (!el) {
          el = new Audio(clip.src);
          this.htmlAudioMap.set(clip.id, el);
        }
        if (inRange) {
          el.volume = Math.max(0, Math.min(1, vol));
          const targetTime = clip.trimStart + localTime;
          if (Math.abs(el.currentTime - targetTime) > 0.25) {
            el.currentTime = targetTime;
          }
          if (el.paused) {
            el.play().catch(() => {});
          }
        } else if (!el.paused) {
          el.pause();
        }
      } else if (inRange && clip.synthStyle) {
        const bpm = clip.bpm ?? 120;
        const stepDuration = 60 / bpm / 2; // eighth note
        const stepIdx = Math.floor(localTime / stepDuration);
        if (stepIdx !== this.lastBeatIndex) {
          this.lastBeatIndex = stepIdx;
          this.triggerSynthStep(clip.synthStyle, stepIdx, vol * 0.65);
        }
      }
    }
  }

  public async extractWaveformFromUrl(url: string, bars = 48): Promise<number[]> {
    try {
      const ctx = this.ensureContext();
      const resp = await fetch(url);
      const buf = await resp.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf);
      const data = audioBuf.getChannelData(0);
      const blockSize = Math.floor(data.length / bars);
      const peaks: number[] = [];
      for (let i = 0; i < bars; i++) {
        let max = 0;
        const start = i * blockSize;
        for (let j = 0; j < blockSize; j += 8) {
          const val = Math.abs(data[start + j] || 0);
          if (val > max) max = val;
        }
        peaks.push(Math.min(1, Math.max(0.12, max)));
      }
      return peaks;
    } catch {
      return Array.from({ length: bars }, (_, i) => 0.25 + Math.abs(Math.sin(i * 0.5)) * 0.65);
    }
  }
}

export const audioEngine = new StudioAudioEngine();
