import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createViteHarness, installBrowserStubs } from './_viteHarness.mjs';

const env = installBrowserStubs();
let vite;

before(async () => {
  vite = await createViteHarness();
});

after(async () => {
  await vite.close();
});

beforeEach(() => {
  env.reset();
  vite.moduleGraph.invalidateAll();
});

test('math utilities clamp, interpolate, damp, wrap, ease, and stay finite', async () => {
  const { U, hash1, noise1 } = await vite.ssrLoadModule('/src/core/math.ts');

  assert.equal(U.clamp(-5, 0, 10), 0);
  assert.equal(U.clamp(15, 0, 10), 10);
  assert.equal(U.clamp(4.5, 0, 10), 4.5);

  assert.equal(U.lerp(10, 20, 0), 10);
  assert.equal(U.lerp(10, 20, 0.5), 15);
  assert.equal(U.lerp(10, 20, 1), 20);

  // damp identity at dt=0 and frame-rate invariance between 1 large step vs 6 small steps
  assert.equal(U.damp(3, 9, 4, 0), 3);
  const singleStep = U.damp(0, 100, 3, 0.6);
  let multiStep = 0;
  for (let i = 0; i < 6; i++) multiStep = U.damp(multiStep, 100, 3, 0.1);
  assert.ok(Math.abs(singleStep - multiStep) < 1e-9);
  assert.ok(singleStep > 0 && singleStep < 100);

  // wrap angles into [-PI, PI]
  const wrappedPos = U.wrap(Math.PI * 3.25);
  const wrappedNeg = U.wrap(-Math.PI * 2.5);
  assert.ok(wrappedPos >= -Math.PI && wrappedPos <= Math.PI);
  assert.ok(wrappedNeg >= -Math.PI && wrappedNeg <= Math.PI);
  assert.ok(Math.abs(wrappedPos - -Math.PI * 0.75) < 1e-12);
  assert.ok(Math.abs(wrappedNeg - -Math.PI * 0.5) < 1e-12);

  assert.equal(U.easeInOut(0), 0);
  assert.equal(U.easeInOut(0.5), 0.5);
  assert.equal(U.easeInOut(1), 1);
  assert.ok(Math.abs(U.easeOutBack(0)) < 1e-12);
  assert.ok(Math.abs(U.easeOutBack(1) - 1) < 1e-12);
  assert.ok(U.easeOutBack(0.6) > 1);

  for (let i = -20; i <= 20; i++) {
    const h = hash1(i * 0.73);
    assert.ok(Number.isFinite(h) && h >= 0 && h < 1);
    const n = noise1(i * 0.37);
    assert.ok(Number.isFinite(n) && n >= -1 && n <= 1);
  }
  assert.equal(hash1(42), hash1(42));
});

test('hudStore fmt replaces tokens cleanly and caches unchanged DOM writes', async () => {
  const { fmt, setStyle, setText, domCache } = await vite.ssrLoadModule('/src/ui/hudStore.ts');
  domCache.clear();

  assert.equal(fmt('Jump to {year}', { year: 1985 }), 'Jump to 1985');
  assert.equal(fmt('{pct}% · {label}', { pct: 0, label: 'OK' }), '0% · OK');
  assert.equal(fmt('Keep {unknown} in {year}', { year: 2015 }), 'Keep {unknown} in 2015');
  assert.equal(fmt('{year}-{year}', { year: 1885 }), '1885-1885');

  const scoreEl = env.registerElement('score');
  setText('score', '000100');
  setText('score', '000100');
  setText('score', '000200');
  assert.equal(scoreEl.textContent, '000200');
  assert.equal(scoreEl._counts.textContentSets, 2);

  const barEl = env.registerElement('mphBar');
  setStyle('mphBar', 'width', '50%');
  setStyle('mphBar', 'width', '50%');
  setStyle('mphBar', 'width', '75%');
  assert.equal(barEl.style.width, '75%');
  assert.equal(barEl._counts.styleSets, 2);
});

test('effectsReduced toggle persists in localStorage independently of OS setting', async () => {
  const { PARAMS, setEffectsReduced, toggleEffectsReduced } = await vite.ssrLoadModule('/src/core/params.ts');

  assert.equal(PARAMS.effectsReduced, false);
  assert.equal(toggleEffectsReduced(), true);
  assert.equal(PARAMS.effectsReduced, true);
  assert.equal(JSON.parse(env.storage.get('fluxchase.v3.effectsReduced')), true);

  // Reload module to verify persistence survives page reload
  vite.moduleGraph.invalidateAll();
  const reloaded = await vite.ssrLoadModule('/src/core/params.ts');
  assert.equal(reloaded.PARAMS.effectsReduced, true);

  assert.equal(setEffectsReduced(false), false);
  assert.equal(JSON.parse(env.storage.get('fluxchase.v3.effectsReduced')), false);
});
