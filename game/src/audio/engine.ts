import { LORE_CONFIG } from '../config/lore.config';
import { U } from '../core/math';
import { THRESHOLD } from '../core/params';
import { Store } from '../core/store';

const ICON_SOUND =
  '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>';
const ICON_MUTE =
  '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>';

interface EngineNodes {
  pan: StereoPannerNode | GainNode;
  out: GainNode;
  lp: BiquadFilterNode;
  o1: OscillatorNode;
  o2: OscillatorNode;
  o3: OscillatorNode;
  gi: GainNode;
  wh: OscillatorNode;
  whG: GainNode;
  lfo: OscillatorNode;
  lfoG: GainNode;
  wbp: BiquadFilterNode;
  wG: GainNode;
}

interface AmbienceNodes {
  rG: GainNode;
  hG: GainNode;
}

export interface EngineTelemetryInput {
  active: boolean;
  rpm?: number;
  load?: number;
  mph?: number;
  pan?: number;
  ts?: number;
  vol?: number;
}

/**
 * Procedural Web Audio DSP Graph:
 * Real RPM-driven V6 synthesis, tremolo flux hum, wind rush,
 * ambient rain/city hum, synthetic impulse reverb, and stereo panning.
 */
export const AudioFX = (() => {
  let ctx: AudioContext | null = null;
  let comp: DynamicsCompressorNode | null = null;
  let master: GainNode | null = null;
  let verb: ConvolverNode | null = null;
  let send: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let muted = Store.get<boolean>('muted', false);
  let E: EngineNodes | null = null;
  let A: AmbienceNodes | null = null;
  let bonusTimer: number | null = null;
  let bonusNextTime = 0;
  let bonusStep = 0;
  let bonusIntensity = 0;
  let bgSuspended = false;

  // 4-bar 80s space-adventure synthwave loop (Dm -> Bb -> F -> C)
  const CHORD_BASS = [73.42, 58.27, 87.31, 65.41] as const; // D2, Bb1, F2, C2
  const CHORD_ARP = [
    [293.66, 349.23, 440.0, 587.33],
    [233.08, 293.66, 349.23, 466.16],
    [349.23, 440.0, 523.25, 698.46],
    [261.63, 329.63, 392.0, 523.25],
  ] as const;
  const HERO_LEAD = [
    587.33, 0, 659.25, 698.46, 880.0, 0, 698.46, 659.25,
    587.33, 0, 523.25, 466.16, 523.25, 0, 587.33, 0,
  ] as const;
  const LYDIAN_STEPS = [0, 2, 4, 6, 7, 9, 11, 12, 14] as const;
  // Extracted from _assets/Volver_Al_Futuro_Sms-notification_sound-1485439.mid (leading 1.649s silence trimmed)
  const NEWSPAPER_MIDI_NOTES: ReadonlyArray<readonly [number, number, number, number]> = [
    [987.77, 0.0, 0.337, 43 / 80],    // B5
    [1396.91, 0.0, 0.337, 56 / 80],   // F6
    [1567.98, 0.139, 0.07, 46 / 80],  // G6 (grace)
    [1567.98, 0.208, 1.429, 66 / 80], // G6 (sustain)
    [1567.98, 1.638, 0.185, 80 / 80], // G6 (accent)
  ] as const;

  const ui = (): void => {
    const icon = document.getElementById('muteIcon');
    if (icon) icon.innerHTML = muted ? ICON_MUTE : ICON_SOUND;
    const homeIcon = document.getElementById('homeMuteIcon');
    if (homeIcon) homeIcon.innerHTML = muted ? ICON_MUTE : ICON_SOUND;
    const homeLabel = document.getElementById('homeMuteLabel');
    if (homeLabel) homeLabel.textContent = muted ? LORE_CONFIG.hudLabels.muteOffLabel : LORE_CONFIG.hudLabels.muteOnLabel;
    const muteBtn = document.getElementById('muteBtn');
    if (muteBtn) {
      muteBtn.classList.toggle('is-muted', muted);
      muteBtn.setAttribute('aria-pressed', String(muted));
    }
    const homeBtn = document.getElementById('homeMuteBtn');
    if (homeBtn) {
      homeBtn.classList.toggle('is-muted', muted);
      homeBtn.setAttribute('aria-pressed', String(muted));
    }
  };
  ui();

  const osc = (type: OscillatorType, f: number): OscillatorNode => {
    const o = ctx!.createOscillator();
    o.type = type;
    o.frequency.value = f;
    return o;
  };
  const gain = (v: number): GainNode => {
    const g = ctx!.createGain();
    g.gain.value = v;
    return g;
  };
  const filt = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => {
    const b = ctx!.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const T = (): number => ctx!.currentTime;
  const setT = (p: AudioParam, v: number, tc = 0.06): AudioParam => p.setTargetAtTime(v, T(), tc);

  function makeNoise(sec: number): AudioBuffer {
    const b = ctx!.createBuffer(1, Math.floor(ctx!.sampleRate * sec), ctx!.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function makeImpulse(sec: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx!.sampleRate * sec);
    const b = ctx!.createBuffer(2, len, ctx!.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  function loopNoise(): AudioBufferSourceNode {
    const s = ctx!.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    return s;
  }

  function panner(): StereoPannerNode | GainNode {
    return typeof ctx!.createStereoPanner === 'function' ? ctx!.createStereoPanner() : gain(1);
  }

  function buildEngine(): void {
    const pan = panner();
    const out = gain(0.0001);
    const lp = filt('lowpass', 400, 1.4);
    const o1 = osc('sawtooth', 60);
    const o2 = osc('square', 30);
    const o3 = osc('sawtooth', 120.6);
    o1.connect(gain(0.5)).connect(lp);
    o2.connect(gain(0.2)).connect(lp);
    o3.connect(gain(0.14)).connect(lp);
    const intake = loopNoise();
    const gi = gain(0);
    intake.connect(filt('bandpass', 900, 1.8)).connect(gi).connect(lp);
    lp.connect(out);
    out.connect(pan);
    pan.connect(comp!);
    const es = gain(0.12);
    out.connect(es);
    es.connect(send!);

    const wh = osc('sine', 300);
    const whG = gain(0.0001);
    const trem = gain(1);
    const lfo = osc('sine', 4);
    const lfoG = gain(0);
    lfo.connect(lfoG);
    lfoG.connect(trem.gain);
    wh.connect(whG).connect(trem).connect(pan);

    const wn = loopNoise();
    const wbp = filt('bandpass', 700, 0.6);
    const wG = gain(0.0001);
    wn.connect(wbp).connect(wG).connect(comp!);

    [o1, o2, o3, intake, wh, lfo, wn].forEach((n) => n.start());
    E = { pan, out, lp, o1, o2, o3, gi, wh, whG, lfo, lfoG, wbp, wG };
  }

  function buildAmbience(): void {
    const r = loopNoise();
    const rG = gain(0.0001);
    r.connect(filt('highpass', 1400, 0.5)).connect(filt('lowpass', 7500, 0.5)).connect(rG).connect(comp!);
    const h = loopNoise();
    const hG = gain(0.0001);
    h.connect(filt('lowpass', 150, 0.8)).connect(hG).connect(comp!);
    r.start();
    h.start();
    A = { rG, hG };
  }

  function init(): void {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 20;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      master = gain(muted ? 0 : 0.9);
      comp.connect(master);
      master.connect(ctx.destination);
      verb = ctx.createConvolver();
      verb.buffer = makeImpulse(2.8, 2.4);
      send = gain(1);
      send.connect(verb);
      verb.connect(comp);
      noiseBuf = makeNoise(2);
      buildEngine();
      buildAmbience();
    }
    if (!document.hidden && !bgSuspended && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function suspendForBackground(): void {
    bgSuspended = true;
    if (!ctx) return;
    if (master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
    }
    if (ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resumeFromBackground(): void {
    if (document.hidden) return;
    bgSuspended = false;
    if (!ctx) return;
    if (master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0 : 0.9, T(), 0.03);
    }
    if (bonusTimer !== null) {
      bonusNextTime = ctx.currentTime + 0.05;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendForBackground();
    else resumeFromBackground();
  });
  window.addEventListener('pagehide', suspendForBackground);
  window.addEventListener('pageshow', () => {
    if (!document.hidden) resumeFromBackground();
  });
  document.addEventListener('freeze', suspendForBackground);
  document.addEventListener('resume', () => {
    if (!document.hidden) resumeFromBackground();
  });

  function engine(s: EngineTelemetryInput): void {
    if (!ctx || !E) return;
    if (!s.active) {
      setT(E.out.gain, 0.0001, 0.12);
      setT(E.whG.gain, 0.0001, 0.12);
      setT(E.wG.gain, 0.0001, 0.2);
      setT(E.gi.gain, 0, 0.12);
      return;
    }
    const mph = s.mph ?? 0;
    const rpm = s.rpm ?? 900;
    const load = s.load ?? 0;
    const ratio = U.clamp(mph / THRESHOLD, 0, 1.1);
    const ps = 0.72 + 0.28 * (s.ts ?? 1);
    const f = (rpm / 20) * ps;
    setT(E.o1.frequency, f, 0.03);
    setT(E.o2.frequency, f * 0.5, 0.03);
    setT(E.o3.frequency, f * 2.01, 0.03);
    setT(E.lp.frequency, 260 + load * 1500 + rpm * 0.18, 0.05);
    setT(E.gi.gain, 0.15 + load * 0.35, 0.05);
    setT(E.out.gain, (0.03 + load * 0.045 + ratio * 0.02) * (s.vol ?? 1), 0.05);
    setT(E.wh.frequency, (260 + Math.pow(ratio, 1.5) * 1350) * ps, 0.05);
    setT(E.whG.gain, (0.005 + Math.pow(ratio, 2.2) * 0.05) * (s.vol ?? 1), 0.06);
    setT(E.lfo.frequency, 3 + Math.pow(ratio, 3) * 22, 0.1);
    setT(E.lfoG.gain, 0.2 + ratio * 0.5, 0.1);
    setT(E.wbp.frequency, 500 + ratio * 1600, 0.1);
    setT(E.wG.gain, Math.pow(ratio, 2) * 0.07 * (s.vol ?? 1), 0.1);
    if ('pan' in E.pan) setT(E.pan.pan, U.clamp(s.pan || 0, -0.85, 0.85), 0.05);
  }

  function ambience(rain: number, hum: number): void {
    if (!ctx || !A) return;
    setT(A.rG.gain, 0.0001 + rain * 0.055, 0.5);
    setT(A.hG.gain, 0.0001 + hum * 0.05, 0.5);
  }

  function tone(
    f0: number,
    f1: number | null,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.15,
    delay = 0,
    wet = 0.2,
    panv = 0
  ): void {
    if (!ctx || muted) return;
    const t = T() + delay;
    const o = osc(type, f0);
    const g = gain(0.0001);
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = g;
    if (panv && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = U.clamp(panv, -1, 1);
      g.connect(p);
      node = p;
    }
    o.connect(g);
    node.connect(comp!);
    if (wet > 0) {
      const w = gain(wet);
      node.connect(w);
      w.connect(send!);
    }
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function burst(
    dur: number,
    vol: number,
    f0: number,
    f1: number,
    type: BiquadFilterType = 'lowpass',
    delay = 0,
    wet = 0.3,
    q = 0.8,
    panv = 0
  ): void {
    if (!ctx || muted) return;
    const t = T() + delay;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = filt(type, f0, q);
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = gain(0.0001);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = g;
    if (panv && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = U.clamp(panv, -1, 1);
      g.connect(p);
      node = p;
    }
    s.connect(f).connect(g);
    node.connect(comp!);
    if (wet > 0) {
      const w = gain(wet);
      node.connect(w);
      w.connect(send!);
    }
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  function scheduleNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    at: number,
    wet = 0.25,
    lpFreq = 0
  ): void {
    if (!ctx || muted) return;
    const o = osc(type, freq);
    const g = gain(0.0001);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    if (lpFreq > 0) {
      const f = filt('lowpass', lpFreq, 1.8);
      o.connect(f).connect(g);
    } else {
      o.connect(g);
    }
    g.connect(comp!);
    if (wet > 0) {
      const w = gain(wet);
      g.connect(w);
      w.connect(send!);
    }
    o.start(at);
    o.stop(at + dur + 0.03);
  }

  function scheduleDrum(kind: 'kick' | 'snare' | 'hat', at: number): void {
    if (!ctx || muted) return;
    if (kind === 'kick') {
      const o = osc('sine', 135);
      o.frequency.setValueAtTime(135, at);
      o.frequency.exponentialRampToValueAtTime(42, at + 0.11);
      const g = gain(0.0001);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.24, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      o.connect(g).connect(comp!);
      o.start(at);
      o.stop(at + 0.16);
      return;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const isHat = kind === 'hat';
    const f = filt(isHat ? 'highpass' : 'bandpass', isHat ? 6200 : 1850, isHat ? 0.9 : 1.1);
    const dur = isHat ? 0.05 : 0.13;
    const vol = isHat ? 0.045 : 0.11;
    const g = gain(0.0001);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(comp!);
    if (!isHat) {
      const w = gain(0.25);
      g.connect(w);
      w.connect(send!);
    }
    s.start(at, Math.random());
    s.stop(at + dur + 0.03);
  }

  function tickBonusMusic(): void {
    if (!ctx || bonusTimer === null || bgSuspended || document.hidden || ctx.state !== 'running') return;
    const bpm = 136 + Math.min(bonusIntensity, 6) * 5;
    const secPer16th = 60 / bpm / 4;
    while (bonusNextTime < ctx.currentTime + 0.1) {
      const bar = Math.floor(bonusStep / 16) % 4;
      const s16 = bonusStep & 15;
      const at = bonusNextTime;
      if (!muted) {
        // Driving 80s octave synth bass
        const bassF = CHORD_BASS[bar] * (s16 % 2 === 1 ? 2 : 1);
        scheduleNote(bassF, secPer16th * 0.85, 'sawtooth', 0.095, at, 0.08, 620);

        // Cosmic 16th-note arpeggio
        const arpF = CHORD_ARP[bar][s16 % 4];
        scheduleNote(arpF, secPer16th * 0.78, 'triangle', 0.052, at, 0.34);

        // Synthwave drums
        if (s16 % 4 === 0) scheduleDrum('kick', at);
        if (s16 === 4 || s16 === 12) scheduleDrum('snare', at);
        if (s16 % 2 === 1) scheduleDrum('hat', at);

        // Adaptive lead & harmonic shimmer as Super Leños increase
        if (bonusIntensity >= 1) {
          const leadF = HERO_LEAD[s16];
          if (leadF > 0) scheduleNote(leadF, secPer16th * 1.7, 'sawtooth', 0.046, at, 0.38, 2200);
        }
        if (bonusIntensity >= 2 && s16 % 4 === 2) {
          scheduleNote(arpF * 1.5, secPer16th * 1.4, 'sine', 0.042, at, 0.45);
        }
      }
      bonusNextTime += secPer16th;
      bonusStep = (bonusStep + 1) & 63;
    }
  }

  function setBonusMusic(active: boolean, intensity = 0): void {
    bonusIntensity = intensity;
    if (active) {
      if (!ctx) init();
      if (!ctx) return;
      if (bonusTimer === null) {
        bonusNextTime = ctx.currentTime + 0.05;
        bonusStep = 0;
        bonusTimer = window.setInterval(tickBonusMusic, 25);
      }
    } else if (bonusTimer !== null) {
      window.clearInterval(bonusTimer);
      bonusTimer = null;
    }
  }

  return {
    init,
    engine,
    ambience,
    setBonusMusic,
    suspendForBackground,
    resumeFromBackground,
    refreshIcon: ui,
    get ready(): boolean {
      return !!ctx && ctx.state === 'running';
    },
    get muted(): boolean {
      return muted;
    },
    get context(): AudioContext | null {
      return ctx;
    },
    get destination(): AudioNode | null {
      return comp;
    },
    toggleMute(): void {
      muted = !muted;
      Store.set('muted', muted);
      ui();
      if (master && ctx && !bgSuspended && !document.hidden) {
        master.gain.setTargetAtTime(muted ? 0 : 0.9, T(), 0.04);
      }
    },
    spawn: (p: number): void => {
      tone(180, 520, 0.35, 'sawtooth', 0.05, 0, 0.4, p);
      burst(0.45, 0.12, 6000, 700, 'highpass', 0, 0.5, 0.8, p);
    },
    lockTick: (pr: number): void => tone(820 + pr * 900, null, 0.035, 'square', 0.018, 0, 0),
    locked: (): void => tone(1500, 1900, 0.08, 'square', 0.03, 0, 0.1),
    capture: (combo: number, p: number): void => {
      const b = 330 * Math.pow(2, Math.min(combo, 8) / 12);
      tone(b, b, 0.55, 'triangle', 0.13, 0, 0.45, p);
      tone(b * 1.26, null, 0.55, 'sine', 0.09, 0.04, 0.45, p);
      tone(b * 1.5, null, 0.7, 'sine', 0.09, 0.08, 0.55, p);
      burst(0.12, 0.22, 3000, 400, 'bandpass', 0, 0.2, 1.5, p);
      tone(92, 44, 0.28, 'sine', 0.24, 0, 0);
    },
    shift: (p: number): void => burst(0.07, 0.07, 2600, 900, 'bandpass', 0, 0, 2, p),
    crackle: (p: number): void => burst(0.06, 0.06, 6000, 2500, 'highpass', 0, 0.3, 0.8, p),
    escape: (p: number): void => {
      burst(1.6, 0.55, 4200, 60, 'lowpass', 0, 0.6, 0.8, p);
      tone(120, 28, 1.3, 'sawtooth', 0.26, 0, 0.3);
      tone(2400, 180, 0.7, 'sine', 0.1, 0, 0.5, p);
      tone(55, 30, 1.5, 'sine', 0.34, 0.02, 0);
    },
    discharge: (step: number, p = 0): void => {
      tone(500 + step * 160, 1400 + step * 200, 0.22, 'sawtooth', 0.09, 0, 0.4, p);
      burst(0.3, 0.22, 7000, 1500, 'highpass', 0, 0.5, 0.8, p);
    },
    flyby: (): void => {
      burst(1.0, 0.38, 600, 3200, 'bandpass', 0, 0.4, 1.2, -0.4);
      burst(1.0, 0.34, 2600, 200, 'bandpass', 0.55, 0.5, 1.2, 0.4);
      tone(240, 60, 1.2, 'sawtooth', 0.16, 0.3, 0.3);
    },
    thunder: (d = 0.5): void => {
      burst(0.25, 0.4 * (1 - d * 0.5), 5000, 800, 'lowpass', d * 0.5, 0.4);
      burst(2.8, 0.42, 700, 40, 'lowpass', 0.1 + d * 0.9, 0.7);
    },
    powerup: (): void => {
      tone(660, 990, 0.18, 'sine', 0.11, 0, 0.4);
      tone(990, 1320, 0.25, 'triangle', 0.09, 0.09, 0.5);
    },
    hazard: (): void => {
      tone(180, 70, 0.4, 'sawtooth', 0.15, 0, 0.2);
      burst(0.35, 0.2, 1200, 200, 'bandpass', 0, 0.2, 3);
    },
    inversion: (): void => {
      tone(960, 180, 0.48, 'sawtooth', 0.14, 0, 0.35);
      tone(210, 860, 0.42, 'triangle', 0.11, 0.04, 0.4);
      burst(0.32, 0.18, 400, 3200, 'bandpass', 0, 0.3, 2.5);
    },
    absorb: (): void => tone(700 + Math.random() * 300, 1200, 0.09, 'sine', 0.03, 0, 0.3),
    eraJump: (): void => {
      burst(1.2, 0.38, 200, 8000, 'bandpass', 0, 0.6, 1.5);
      tone(80, 640, 1.0, 'sawtooth', 0.11, 0, 0.5);
      tone(1200, 300, 1.2, 'sine', 0.07, 0.5, 0.6);
    },
    whistle: (semitoneShift = 0): void => {
      const mul = Math.pow(2, U.clamp(semitoneShift, 0, 6) / 12);
      tone(311 * mul, 300 * mul, 1.4, 'sawtooth', 0.05, 0, 0.7, -0.6);
      tone(370 * mul, 362 * mul, 1.4, 'sawtooth', 0.045, 0, 0.7, -0.6);
      tone(466 * mul, 460 * mul, 1.4, 'triangle', 0.04, 0, 0.7, -0.6);
    },
    chuff: (p: number): void => burst(0.16, 0.08, 1600, 300, 'bandpass', 0, 0.3, 1.2, p),
    newspaper: (p = 0): void => {
      burst(0.08, 0.055, 2600, 1100, 'bandpass', 0, 0.15, 1.4, p);
      for (let i = 0; i < NEWSPAPER_MIDI_NOTES.length; i++) {
        const [freq, delay, dur, vel] = NEWSPAPER_MIDI_NOTES[i];
        const noteDur = Math.min(1.1, Math.max(0.12, dur));
        tone(freq, null, noteDur, 'triangle', 0.095 * vel, delay, 0.42, p);
        tone(freq * 2, null, noteDur * 0.72, 'sine', 0.032 * vel, delay, 0.45, p);
      }
    },
    trainWarp: (p = 0): void => {
      tone(520, 140, 0.28, 'sine', 0.11, 0, 0.5, p);
      tone(190, 740, 0.32, 'triangle', 0.09, 0.04, 0.5, p);
      burst(0.24, 0.14, 1800, 4200, 'bandpass', 0, 0.45, 2.0, p);
    },
    superLog: (streak: number, phase = 1, p = 0): void => {
      const semi = LYDIAN_STEPS[Math.min(Math.max(0, streak - 1), LYDIAN_STEPS.length - 1)];
      const root = 392 * Math.pow(2, semi / 12);
      tone(root, root * 1.12, 0.24, 'triangle', 0.13, 0, 0.4, p);
      tone(root * 1.5, null, 0.3, 'sine', 0.095, 0.045, 0.48, p);
      if (phase >= 2) tone(root * 2.0, null, 0.22, 'sine', 0.055, 0.07, 0.4, p);
      if (phase >= 3) tone(root * 1.5, root * 2.0, 0.2, 'triangle', 0.045, 0.03, 0.35, p);
      burst(0.18, 0.16, 900, 2600, 'bandpass', 0, 0.3, 1.4, p);
    },
    fluxRing: (p = 0): void => {
      tone(587.33, null, 0.24, 'sine', 0.11, 0, 0.45, p);
      tone(880.0, null, 0.28, 'triangle', 0.1, 0.04, 0.48, p);
      tone(1174.66, null, 0.36, 'sine', 0.11, 0.08, 0.55, p);
      burst(0.16, 0.12, 2400, 5200, 'highpass', 0.02, 0.35, 1.2, p);
    },
    steamLeak: (p = 0): void => {
      burst(0.16, 0.16, 2400, 420, 'bandpass', 0, 0.22, 1.8, p);
      tone(260, 150, 0.18, 'triangle', 0.09, 0, 0.25, p);
    },
    clockTick: (urgent = false): void => {
      tone(urgent ? 1240 : 980, null, 0.03, 'square', 0.024, 0, 0.08);
    },
    boilerActivate: (tier: number): void => {
      const base = 330 + tier * 55;
      tone(base, null, 0.24, 'sawtooth', 0.08, 0, 0.45);
      tone(base * 1.25, null, 0.28, 'triangle', 0.09, 0.07, 0.45);
      tone(base * 1.5, null, 0.45, 'sine', 0.11, 0.14, 0.55);
      burst(0.32, 0.16, 400, 2200, 'bandpass', 0, 0.4, 1.2);
    },
    shieldBlock: (p = 0): void => {
      tone(980, 1520, 0.14, 'triangle', 0.11, 0, 0.35, p);
      burst(0.14, 0.14, 3200, 1100, 'bandpass', 0, 0.3, 2.2, p);
    },
    paradox: (p = 0): void => {
      tone(340, 88, 0.55, 'sawtooth', 0.14, 0, 0.45, p);
      tone(740, 220, 0.48, 'triangle', 0.11, 0.04, 0.5, p);
      burst(0.4, 0.18, 2200, 320, 'bandpass', 0, 0.45, 2.0, p);
    },
    gameOver: (): void => {
      tone(300, 140, 0.5, 'sawtooth', 0.13, 0, 0.4);
      tone(220, 90, 0.7, 'sawtooth', 0.13, 0.25, 0.5);
    },
    ui: (): void => tone(1200, null, 0.04, 'sine', 0.035, 0, 0),
  };
})();
