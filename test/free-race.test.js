import test from 'node:test';
import assert from 'node:assert/strict';
import { canAnimatePair, createFreeRace, freeRaceFinished, stepFreeRace } from '../dist/free-race-logic.js';

test('only two drawable clocks enter the animated race', () => {
  assert.equal(canAnimatePair([2n, 150n]), true);
  assert.equal(canAnimatePair([150n, 151n]), false);
  assert.equal(canAnimatePair([9n]), false);
  assert.equal(canAnimatePair([9, 25n]), false);
});

test('any two small numbers race together and each stops at its own first drain', () => {
  const races = createFreeRace([9n, 25n]);
  while (!freeRaceFinished(races)) stepFreeRace(races);
  assert.deepEqual(races.map((race) => race.tick), [3, 5]);
  assert.deepEqual(races.map((race) => race.firstDrain.tick), [3, 5]);
  assert.deepEqual(races[0].walkers[2].landings, [3, 6, 0]);
  assert.deepEqual(races[1].walkers[4].landings, [5, 10, 15, 20, 0]);
});
