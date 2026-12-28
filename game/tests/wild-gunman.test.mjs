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

function advanceUntil(sim, predicate, maxSteps = 2500, dt = 0.02) {
  for (let i = 0; i < maxSteps; i++) {
    sim.update(dt);
    if (predicate()) return true;
  }
  return false;
}

test('WildGunmanSim transitions ATTRACT -> READY -> DUEL and switches Game A/B via sight', async () => {
  const { WildGunmanSim } = await vite.ssrLoadModule('/src/arcade/wildGunmanSim.ts');
  const sim = new WildGunmanSim();

  assert.equal(sim.screen, 'ATTRACT');
  sim.setSight(400, 200, true);
  assert.equal(sim.selectedMode, 'A');
  sim.setSight(400, 320, true);
  assert.equal(sim.selectedMode, 'B');

  sim.selectedMode = 'A';
  assert.equal(sim.handleTrigger(400, 240), true);
  assert.equal(sim.screen, 'READY');
  assert.equal(sim.round, 1);
  assert.equal(sim.lives, 3);

  const enteredDuel = advanceUntil(sim, () => sim.screen === 'DUEL', 200, 0.02);
  assert.equal(enteredDuel, true);
});

test('early shot before FIRE triggers foul and costs a life', async () => {
  const { WildGunmanSim } = await vite.ssrLoadModule('/src/arcade/wildGunmanSim.ts');
  const sim = new WildGunmanSim();
  sim.selectedMode = 'A';
  sim.startNewSeries();

  advanceUntil(sim, () => sim.screen === 'DUEL', 200, 0.02);
  const snap = sim.getDuelSnapshot();
  assert.equal(snap.anySaidFire, false);

  assert.equal(sim.handleTrigger(snap.targets[0].px, snap.targets[0].py), true);
  assert.equal(sim.screen, 'ROUND_RESULT');
  assert.equal(sim.getDuelSnapshot().outcome, 'foul');
  assert.equal(sim.lives, 2);
  assert.equal(sim.streak, 0);
});

test('empty ammo before hitting outlaw triggers ammo loss outcome', async () => {
  const { WildGunmanSim } = await vite.ssrLoadModule('/src/arcade/wildGunmanSim.ts');
  const sim = new WildGunmanSim();
  sim.selectedMode = 'A';
  sim.startNewSeries();

  advanceUntil(sim, () => sim.getDuelSnapshot().anySaidFire, 600, 0.02);
  while (sim.screen === 'DUEL' && sim.ammo > 0) {
    sim.handleTrigger(10, 10);
  }
  assert.equal(sim.screen, 'ROUND_RESULT');
  assert.equal(sim.getDuelSnapshot().outcome, 'ammo');
  assert.equal(sim.lives, 2);
});

test('valid hits clear all 8 rounds, persist arcadeBest, and emit run:finished', async () => {
  const { WildGunmanSim, WG_TOTAL_ROUNDS } = await vite.ssrLoadModule('/src/arcade/wildGunmanSim.ts');
  const { eventBus } = await vite.ssrLoadModule('/src/core/eventBus.ts');

  const events = [];
  eventBus.on('run:finished', (payload) => events.push(payload));

  const sim = new WildGunmanSim();
  sim.selectedMode = 'A';
  sim.startNewSeries();

  for (let round = 1; round <= WG_TOTAL_ROUNDS; round++) {
    const readyToFire = advanceUntil(
      sim,
      () => sim.screen === 'DUEL' && sim.getDuelSnapshot().anySaidFire,
      800,
      0.015
    );
    assert.equal(readyToFire, true, `round ${round} failed to reach FIRE`);

    const target = sim.getDuelSnapshot().targets[0];
    assert.equal(target.active, true);
    assert.equal(sim.handleTrigger(target.px, target.py), true);
    assert.equal(sim.screen, 'ROUND_RESULT');
    assert.equal(sim.getDuelSnapshot().outcome, 'win');

    if (round < WG_TOTAL_ROUNDS) {
      const nextStarted = advanceUntil(sim, () => sim.screen === 'DUEL', 400, 0.02);
      assert.equal(nextStarted, true, `round ${round + 1} did not begin`);
    } else {
      const finished = advanceUntil(sim, () => sim.screen === 'SERIES_OVER', 400, 0.02);
      assert.equal(finished, true, 'expected SERIES_OVER after round 8');
    }
  }

  assert.equal(sim.victory, true);
  assert.ok(sim.score >= 1500 + 3 * 500);
  assert.equal(sim.best, sim.score);
  assert.equal(JSON.parse(env.storage.get('fluxchase.v3.arcadeBest')), sim.score);
  assert.equal(events.length, 1);
  assert.equal(events[0].gameMode, 'wild_gunman');
  assert.equal(events[0].score, sim.score);
  assert.equal(events[0].meta.roundsCleared, WG_TOTAL_ROUNDS);
  assert.equal(events[0].meta.won, true);
});
