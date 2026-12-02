# Web Audio DSP Graph, Gesture Unlock & Lifecycle Reference

## 1. Clean `AudioContext` Gesture Unlock

Browsers block audio output until a user gesture occurs. Gate audio startup behind a `BOOT` click or the first `pointerdown` / `keydown` before launching cinematics or gameplay:

```ts
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private comp!: DynamicsCompressorNode;
  private master!: GainNode;
  private reverbSend!: GainNode;
  private muted = false;
  private activeOneShots = 0;
  private readonly maxOneShots = 24;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.buildMasterBus();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }
```

## 2. Persistent Master DSP Bus & Synthetic Convolution Reverb

Route every SFX and continuous synth through a master compressor and optional auxiliary reverb bus:

```ts
  private buildMasterBus(): void {
    const ctx = this.ctx!;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 20;
    this.comp.ratio.value = 5;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.2;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;

    this.comp.connect(this.master);
    this.master.connect(ctx.destination);

    // Synthetic stereo impulse response (2.6s, exponential decay)
    const length = Math.floor(ctx.sampleRate * 2.6);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.4);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = ir;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.22;
    this.reverbSend.connect(convolver);
    convolver.connect(this.comp);
  }
```

## 3. Polyphony Guard, Mute, Tab Visibility & Destroy

- **Polyphony Cap:** Increment `activeOneShots` when spawning a transient voice; decrement and `.disconnect()` in `osc.onended`. Skip low-priority SFX if `activeOneShots >= maxOneShots`.
- **Mute Without Destroying Graph:** Smoothly ramp `this.master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.02)`.
- **Auto-Suspend on Tab Hide:** Call `this.ctx?.suspend()` on `document.hidden` and `this.ctx?.resume()` when returning to `PLAYING`.
- **Clean Shutdown:** On `engine.destroy()`, call `this.ctx?.close()` (or stop owned continuous oscillators) and clear references.
