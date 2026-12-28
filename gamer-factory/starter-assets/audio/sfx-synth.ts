import presetData from './sfx-presets.json';

export type SfxWave = 'square' | 'sawtooth' | 'triangle' | 'sine' | 'noise';

export interface SfxPreset {
  wave: SfxWave;
  freqStart: number;
  freqEnd: number;
  attack: number;
  decay: number;
  gain: number;
  stepAt?: number;
}

export type SfxId = keyof typeof presetData.presets;

export class RetroSfxSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        this.ctx = new Ctor();
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  play(id: SfxId): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const p: SfxPreset = presetData.presets[id];
    const now = ctx.currentTime;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(p.gain, now + p.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + p.attack + p.decay);
    env.connect(ctx.destination);

    if (p.wave === 'noise' && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      src.buffer = this.noiseBuffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(p.freqStart, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, p.freqEnd), now + p.attack + p.decay);
      src.connect(filter);
      filter.connect(env);
      src.start(now);
      src.stop(now + p.attack + p.decay + 0.02);
      return;
    }

    const osc = ctx.createOscillator();
    osc.type = p.wave === 'noise' ? 'square' : p.wave;
    osc.frequency.setValueAtTime(p.freqStart, now);
    if (p.stepAt !== undefined) {
      osc.frequency.setValueAtTime(p.freqEnd, now + p.stepAt);
    } else {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, p.freqEnd), now + p.attack + p.decay);
    }
    osc.connect(env);
    osc.start(now);
    osc.stop(now + p.attack + p.decay + 0.02);
  }
}
