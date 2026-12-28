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
});

test('gearFor maps speeds across all 5 gears monotonically', async () => {
  const { gearFor, GEARS } = await vite.ssrLoadModule('/src/sim/drivetrain.ts');

  assert.equal(gearFor(0), 1);
  assert.equal(gearFor(20), 1);
  assert.equal(gearFor(21), 2);
  assert.equal(gearFor(35), 2);
  assert.equal(gearFor(36), 3);
  assert.equal(gearFor(50), 4);
  assert.equal(gearFor(67), 5);
  assert.equal(gearFor(88), 5);
  assert.equal(gearFor(112), 5);
  assert.equal(GEARS.length, 6);
});

test('worldSpeed scales positively with mph and multiplier', async () => {
  const { worldSpeed } = await vite.ssrLoadModule('/src/sim/drivetrain.ts');

  assert.equal(worldSpeed(0), 5);
  assert.ok(worldSpeed(88) > worldSpeed(40));
  assert.equal(worldSpeed(50, 1.5), worldSpeed(50, 1) * 1.5);
});

test('stepDrivetrain upshifts through gears 1..5, crosses 88 MPH, and stays below vmax', async () => {
  const { car, resetCarDrivetrain, stepDrivetrain } = await vite.ssrLoadModule('/src/sim/drivetrain.ts');
  const { THRESHOLD } = await vite.ssrLoadModule('/src/core/params.ts');

  resetCarDrivetrain(car);
  car.A0 = 22;
  car.vmax = 112;

  let shifts = 0;
  let reachedThreshold = false;
  let shiftPauseObserved = false;
  const dt = 1 / 60;

  for (let i = 0; i < 60 * 15; i++) {
    const shifted = stepDrivetrain(car, dt);
    if (shifted) {
      shifts++;
      assert.equal(car.shift, 0.2);
      shiftPauseObserved = true;
    }
    if (car.mph >= THRESHOLD) reachedThreshold = true;
    assert.ok(Number.isFinite(car.mph) && car.mph >= 0 && car.mph <= car.vmax);
    assert.ok(car.gear >= 1 && car.gear <= 5);
    assert.ok(car.rpm >= 900);
    assert.ok(car.load >= 0.15 && car.load <= 1);
  }

  assert.equal(shifts, 4, 'expected 4 upshifts (1->2->3->4->5)');
  assert.equal(car.gear, 5);
  assert.equal(shiftPauseObserved, true);
  assert.equal(reachedThreshold, true, `expected car to reach ${THRESHOLD} MPH`);

  resetCarDrivetrain(car);
  assert.equal(car.active, false);
  assert.equal(car.phase, 'idle');
  assert.equal(car.mph, 0);
  assert.equal(car.gear, 1);
  assert.equal(car.rpm, 900);
  assert.equal(car.shift, 0);
  assert.equal(car.load, 0);
  assert.equal(car.vel.length(), 0);
});
