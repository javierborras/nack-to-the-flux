import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/** Installs minimal deterministic browser/DOM/Canvas2D stubs for Node unit tests. */
export function installBrowserStubs() {
  const storage = new Map();
  const elements = new Map();
  const noop = () => {};

  const makeMockCtx2D = () => ({
    imageSmoothingEnabled: false,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    stroke: noop,
    fill: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
    measureText: (txt) => ({ width: String(txt).length * 7 }),
  });

  const makeMockElement = (id = '') => {
    const attrs = new Map();
    const classes = new Set();
    const counts = { textContentSets: 0, styleSets: 0 };
    let _textContent = '';
    const style = new Proxy(
      {},
      {
        set(target, prop, value) {
          counts.styleSets++;
          target[prop] = value;
          return true;
        },
        get(target, prop) {
          return target[prop] ?? '';
        },
      }
    );
    return {
      id,
      style,
      _counts: counts,
      width: 800,
      height: 480,
      get textContent() {
        return _textContent;
      },
      set textContent(v) {
        counts.textContentSets++;
        _textContent = String(v);
      },
      innerHTML: '',
      className: '',
      classList: {
        add: (...names) => names.forEach((n) => classes.add(n)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        toggle: (n, force) => {
          const next = force === undefined ? !classes.has(n) : Boolean(force);
          if (next) classes.add(n);
          else classes.delete(n);
          return next;
        },
        contains: (n) => classes.has(n),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      getContext: (kind) => (kind === '2d' ? makeMockCtx2D() : null),
      addEventListener: noop,
      removeEventListener: noop,
    };
  };

  globalThis.localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
    clear: () => storage.clear(),
  };

  globalThis.document = {
    hidden: false,
    title: '',
    fonts: { add: noop },
    getElementById: (id) => elements.get(id) ?? null,
    createElement: (tag) => makeMockElement(tag),
    querySelector: () => null,
    addEventListener: noop,
    removeEventListener: noop,
  };

  globalThis.window = Object.assign(globalThis, {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: noop,
    removeEventListener: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
  });

  if (typeof globalThis.Image === 'undefined') {
    globalThis.Image = class MockImage {
      constructor() {
        this.complete = true;
        this.naturalWidth = 64;
        this.naturalHeight = 96;
        this.decoding = 'async';
        this.onload = null;
        this.onerror = null;
        this._src = '';
      }
      get src() {
        return this._src;
      }
      set src(val) {
        this._src = val;
        if (typeof this.onload === 'function') this.onload();
      }
    };
  }

  return {
    storage,
    elements,
    registerElement(id) {
      const el = makeMockElement(id);
      elements.set(id, el);
      return el;
    },
    reset() {
      storage.clear();
      elements.clear();
    },
  };
}

/** Creates an isolated Vite SSR module loader pointed at the game root. */
export async function createViteHarness() {
  return createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    envDir: fileURLToPath(new URL('.', import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    appType: 'custom',
    logLevel: 'error',
  });
}
