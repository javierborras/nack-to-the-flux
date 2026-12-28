import { AudioFX } from '../audio/engine';

export type OutlawKind = 'Billy' | 'Bob' | 'Mark' | 'Sheffer' | 'Randy';

export interface OutlawSprites {
  walkA: HTMLImageElement;
  walkB: HTMLImageElement;
  stand: HTMLImageElement;
  unholster: HTMLImageElement;
  aim: HTMLImageElement;
  aimNotShine: HTMLImageElement;
  aimWin: HTMLImageElement;
  fall: HTMLImageElement;
  hat: HTMLImageElement | null;
}

export interface WildGunmanImageBank {
  mainBackground: HTMLImageElement;
  background: HTMLImageElement;
  backgroundDark: HTMLImageElement;
  title: HTMLImageElement;
  fireLeft: HTMLImageElement;
  fireRight: HTMLImageElement;
  outlaws: Record<OutlawKind, OutlawSprites>;
}

export type WgSoundId =
  | 'title'
  | 'prepareToPlay'
  | 'oneOutlawIntro'
  | 'twoOutlawsIntro'
  | 'bonusPoint'
  | 'doorOpening'
  | 'fire'
  | 'foul'
  | 'gameOver'
  | 'guyFalling'
  | 'guyHitFloor'
  | 'prepareToShoot'
  | 'shoot'
  | 'youLost'
  | 'youWon';

const BASE = './assets/wild-gunman';

const SOUND_PATHS: Record<WgSoundId, string> = {
  title: `${BASE}/sound/title.mp3`,
  prepareToPlay: `${BASE}/sound/prepare-to-play.mp3`,
  oneOutlawIntro: `${BASE}/sound/one-outlaw-intro.mp3`,
  twoOutlawsIntro: `${BASE}/sound/two-outlaws-intro.mp3`,
  bonusPoint: `${BASE}/sound/bonus-point.mp3`,
  doorOpening: `${BASE}/sound/door-opening.mp3`,
  fire: `${BASE}/sound/fire.mp3`,
  foul: `${BASE}/sound/foul.mp3`,
  gameOver: `${BASE}/sound/game-over.mp3`,
  guyFalling: `${BASE}/sound/guy-falling.mp3`,
  guyHitFloor: `${BASE}/sound/guy-hit-floor.mp3`,
  prepareToShoot: `${BASE}/sound/prepare-to-shoot.mp3`,
  shoot: `${BASE}/sound/shoot.mp3`,
  youLost: `${BASE}/sound/you-lost.mp3`,
  youWon: `${BASE}/sound/you-won.mp3`,
};

function loadImg(relPath: string, onLoaded: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.onload = onLoaded;
  img.onerror = onLoaded;
  img.src = `${BASE}/${relPath}`;
  return img;
}

let assetsStarted = false;
let imagesLoaded = 0;
let imagesTotal = 0;
let imageBank: WildGunmanImageBank | null = null;
let fontsLoaded = false;

const decodedBuffers = new Map<WgSoundId, AudioBuffer>();
const loadingBuffers = new Set<WgSoundId>();
const activeVoices = new Map<
  WgSoundId,
  { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode | null }
>();

function loadFontsOnce(): void {
  if (fontsLoaded || typeof FontFace === 'undefined') return;
  fontsLoaded = true;
  const f1 = new FontFace('Homestead', `url(${BASE}/font/homestead.ttf)`);
  const f2 = new FontFace('HomesteadInline', `url(${BASE}/font/homestead-inline.ttf)`);
  f1.load()
    .then((loaded) => document.fonts.add(loaded))
    .catch(() => {});
  f2.load()
    .then((loaded) => document.fonts.add(loaded))
    .catch(() => {});
}

export function ensureWildGunmanAssets(): WildGunmanImageBank {
  if (imageBank) return imageBank;
  loadFontsOnce();
  assetsStarted = true;

  const track = (): void => {
    imagesLoaded++;
  };
  const img = (p: string): HTMLImageElement => {
    imagesTotal++;
    return loadImg(p, track);
  };

  const makeOutlaw = (slug: string, hasHat: boolean): OutlawSprites => ({
    walkA: img(`picture/outlaw/outlaw-${slug}-walk-a.png`),
    walkB: img(`picture/outlaw/outlaw-${slug}-walk-b.png`),
    stand: img(`picture/outlaw/outlaw-${slug}-stand.png`),
    unholster: img(`picture/outlaw/outlaw-${slug}-unholster.png`),
    aim: img(`picture/outlaw/outlaw-${slug}-aim.png`),
    aimNotShine: img(`picture/outlaw/outlaw-${slug}-aim-eyes-not-shine.png`),
    aimWin: img(`picture/outlaw/outlaw-${slug}-aim-win.png`),
    fall: img(`picture/outlaw/outlaw-${slug}-fall.png`),
    hat: hasHat ? img(`picture/outlaw/outlaw-${slug}-hat.png`) : null,
  });

  imageBank = {
    mainBackground: img('picture/main-background.png'),
    background: img('picture/background.png'),
    backgroundDark: img('picture/background-dark.png'),
    title: img('picture/title.png'),
    fireLeft: img('picture/fire-left.png'),
    fireRight: img('picture/fire-right.png'),
    outlaws: {
      Billy: makeOutlaw('billy', true),
      Bob: makeOutlaw('bob', false),
      Mark: makeOutlaw('mark', true),
      Sheffer: makeOutlaw('sheffer', true),
      Randy: makeOutlaw('randy', true),
    },
  };
  return imageBank;
}

export function areWildGunmanImagesReady(): boolean {
  return assetsStarted && imagesTotal > 0 && imagesLoaded >= imagesTotal;
}

function decodeSound(id: WgSoundId): void {
  const ctx = AudioFX.context;
  if (!ctx || decodedBuffers.has(id) || loadingBuffers.has(id)) return;
  loadingBuffers.add(id);
  fetch(SOUND_PATHS[id])
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buf) => ctx.decodeAudioData(buf))
    .then((decoded) => {
      decodedBuffers.set(id, decoded);
      loadingBuffers.delete(id);
    })
    .catch(() => {
      loadingBuffers.delete(id);
    });
}

export function preloadWildGunmanSounds(): void {
  if (!AudioFX.context) return;
  (Object.keys(SOUND_PATHS) as WgSoundId[]).forEach(decodeSound);
}

export interface PlayWgSoundOptions {
  loop?: boolean;
  volume?: number;
  muffled?: boolean;
}

export function playWgSound(id: WgSoundId, opts: PlayWgSoundOptions = {}): void {
  if (document.hidden) return;
  const ctx = AudioFX.context;
  const dest = AudioFX.destination;
  if (!ctx || !dest) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const buffer = decodedBuffers.get(id);
  if (!buffer) {
    decodeSound(id);
    return;
  }

  stopWgSound(id);

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = Boolean(opts.loop);

  const g = ctx.createGain();
  g.gain.value = opts.volume ?? 0.65;

  let filter: BiquadFilterNode | null = null;
  if (opts.muffled) {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1550;
    filter.Q.value = 0.7;
    src.connect(filter);
    filter.connect(g);
  } else {
    src.connect(g);
  }
  g.connect(dest);

  const voice = { src, gain: g, filter };
  activeVoices.set(id, voice);
  src.onended = () => {
    if (activeVoices.get(id) === voice) {
      activeVoices.delete(id);
    }
    try {
      src.disconnect();
      g.disconnect();
      filter?.disconnect();
    } catch {
      /* already disconnected */
    }
  };
  src.start();
}

export function setWgSoundMix(id: WgSoundId, volume: number, cutoffHz?: number): void {
  const ctx = AudioFX.context;
  const voice = activeVoices.get(id);
  if (!ctx || !voice) return;
  voice.gain.gain.setTargetAtTime(Math.max(0.0001, volume), ctx.currentTime, 0.08);
  if (cutoffHz !== undefined && voice.filter) {
    voice.filter.frequency.setTargetAtTime(cutoffHz, ctx.currentTime, 0.08);
  }
}

export function isWgSoundPlaying(id: WgSoundId): boolean {
  return activeVoices.has(id);
}

export function stopWgSound(id: WgSoundId): void {
  const voice = activeVoices.get(id);
  if (!voice) return;
  activeVoices.delete(id);
  try {
    voice.src.onended = null;
    voice.src.stop();
    voice.src.disconnect();
    voice.gain.disconnect();
    voice.filter?.disconnect();
  } catch {
    /* ignore */
  }
}

export function stopAllWgSounds(): void {
  for (const id of Array.from(activeVoices.keys())) {
    stopWgSound(id);
  }
}
