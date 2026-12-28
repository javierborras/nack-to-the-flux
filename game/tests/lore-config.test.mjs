import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { createViteHarness } from './_viteHarness.mjs';

let vite;

before(async () => {
  vite = await createViteHarness();
});

after(async () => {
  await vite.close();
});

function assertAllStringsNonEmpty(obj, path, failures) {
  if (typeof obj === 'string') {
    if (obj.trim().length === 0) failures.push(path);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertAllStringsNonEmpty(item, `${path}[${idx}]`, failures));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      assertAllStringsNonEmpty(val, `${path}.${key}`, failures);
    }
  }
}

test('LORE_CONFIG exposes 7 complete eras, 7 intro acts, and valid baseEraId', async () => {
  const { LORE_CONFIG } = await vite.ssrLoadModule('/src/config/lore.config.ts');

  assert.equal(LORE_CONFIG.eras.length, 7);
  const expectedIds = [
    '1885',
    '1955_night',
    '1955_storm',
    '1985_plaza',
    '1985_alt',
    '2015_neon',
    '2026_horizon',
  ];
  assert.deepEqual(
    LORE_CONFIG.eras.map((e) => e.id),
    expectedIds
  );
  assert.ok(expectedIds.includes(LORE_CONFIG.baseEraId));

  assert.equal(LORE_CONFIG.introActs.length, 7);
  for (const act of LORE_CONFIG.introActs) {
    assert.ok(act.eraIndex >= 0 && act.eraIndex < LORE_CONFIG.eras.length);
    assert.ok(act.badge.trim().length > 0);
    assert.ok(act.caption.trim().length > 0);
  }
});

test('LORE_CONFIG has zero empty strings across UI, voyage, arcade, and onlineHub', async () => {
  const { LORE_CONFIG } = await vite.ssrLoadModule('/src/config/lore.config.ts');
  const { AVATAR_PRESET_IDS } = await vite.ssrLoadModule('@shared/index');

  const failures = [];
  for (const section of [
    'hudLabels',
    'pauseModal',
    'bootScreen',
    'toasts',
    'popups',
    'overlayLabels',
    'world2015',
    'cafeArcade',
    'voyage',
    'onlineHub',
  ]) {
    assertAllStringsNonEmpty(LORE_CONFIG[section], `LORE_CONFIG.${section}`, failures);
  }
  assert.deepEqual(failures, []);

  assert.equal(LORE_CONFIG.voyage.compassLabels.length, 8);
  assert.deepEqual(Object.keys(LORE_CONFIG.voyage.landmarks).sort(), ['C', 'E', 'N', 'S', 'W']);

  const avatarNames = LORE_CONFIG.onlineHub.profileModal.avatarNames;
  for (const presetId of AVATAR_PRESET_IDS) {
    assert.ok(typeof avatarNames[presetId] === 'string' && avatarNames[presetId].trim().length > 0, presetId);
  }
});

test('voyageWorld VOYAGE_LANDMARKS binds every label to LORE_CONFIG (ADR-0002)', () => {
  const src = readFileSync(
    fileURLToPath(new URL('../src/voyage/voyageWorld.ts', import.meta.url)),
    'utf8'
  );
  for (const id of ['C', 'N', 'E', 'S', 'W']) {
    assert.ok(
      src.includes(`label: LORE_CONFIG.voyage.landmarks.${id}`),
      `Missing LORE_CONFIG binding for landmark ${id}`
    );
  }
  assert.equal(/label:\s*['"]/.test(src), false, 'Found hardcoded landmark string literal');
});
