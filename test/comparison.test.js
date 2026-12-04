import test from 'node:test';
import assert from 'node:assert/strict';
import { createComparison, stepComparison, comparisonTick, comparisonActiveCount, comparisonMovingCount, allVerdictsProven, firstDrainTick, isPrimeClock, isDemonstrationPair } from '../dist/compare-logic.js';

test('chosen prime and composite race uses their own first drain ticks', () => {
  assert.equal(isPrimeClock(5), true);
  assert.equal(isPrimeClock(9), false);
  assert.equal(firstDrainTick(9), 3);
  assert.equal(isDemonstrationPair(5, 9), true);
  assert.equal(isDemonstrationPair(5, 143), false);
  assert.equal(isDemonstrationPair(97, 13), false);
  assert.equal(isDemonstrationPair(2, 4), false);

  const races = createComparison([5, 9]);
  for (let tick = 0; tick < 5; tick++) stepComparison(races);
  assert.equal(races[0].firstDrain.tick, 5);
  assert.equal(races[1].firstDrain.tick, 3);
  assert.equal(races[1].tick, 3);
  assert.equal(comparisonMovingCount(races), 0);
  assert.throws(() => createComparison([5, 143]), RangeError);
});

test('prime 97 waits longer for its first drain than larger composite 143', () => {
  const races = createComparison();
  assert.deepEqual(races.map((race) => race.n), [97, 143]);
  assert.equal(comparisonActiveCount(races), 238);
  assert.equal(comparisonMovingCount(races), 238);
  for (let i = 0; i < 11; i++) stepComparison(races);
  assert.equal(comparisonTick(races), 11);
  assert.equal(races[0].firstDrain, null);
  assert.equal(races[0].walkers[12].landings.length, 11);
  assert.deepEqual(races[1].firstDrain, { tick: 11, winners: [13, 26, 39, 52, 65, 78, 91, 104, 117, 130] });
  assert.equal(races[1].walkers[1].drainTick, null);
  assert.equal(comparisonMovingCount(races), 96);
  assert.equal(allVerdictsProven(races), true);
  assert.ok(comparisonActiveCount(races) > 0);
  for (let i = 11; i < 143; i++) stepComparison(races);
  assert.equal(comparisonMovingCount(races), 0);
  assert.equal(comparisonActiveCount(races), 132);
  assert.equal(races[0].firstDrain.tick, 97);
  assert.equal(races[1].walkers[1].drainTick, null);
  assert.equal(races[1].walkers[1].landings.length, 11);
  assert.equal(races[0].tick, 97);
  assert.equal(races[1].tick, 11);
  assert.equal(comparisonTick(races), 97);
});

test('verdict is not proven before 97 reaches its square root check', () => {
  const races = createComparison();
  for (let i = 0; i < 8; i++) stepComparison(races);
  assert.equal(allVerdictsProven(races), false);
  stepComparison(races);
  assert.equal(races[0].firstDrain, null);
  assert.equal(allVerdictsProven(races), false);
  stepComparison(races);
  assert.equal(allVerdictsProven(races), false);
  stepComparison(races);
  assert.equal(allVerdictsProven(races), true);
  const fresh = createComparison();
  assert.equal(comparisonTick(fresh), 0);
  assert.equal(comparisonActiveCount(fresh), 238);
  assert.ok(fresh.every((race) => race.firstDrain === null && race.walkers.every((walker) => walker.landings.length === 0)));
});
