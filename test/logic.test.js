import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_RACE_LIMIT, INSPECTION_LANDING_LIMIT, parseWholeNumber,
  exactReturnTick, landingAt, createRace, stepRace, activeCount, walkerVisualPosition,
  primeEvidenceReached
} from '../dist/logic.js';

function runTo(n, tick) {
  const race = createRace(n);
  for (let i = 0; i < tick; i++) stepRace(race);
  return race;
}

test('all walkers make their first counted landing together on their home stones', () => {
  const race = runTo(9, 1);
  assert.equal(race.tick, 1);
  assert.ok(race.walkers.every((walker) => walker.position === walker.stride));
  assert.ok(race.walkers.every((walker) => walker.landings.length === 1 && walker.landings[0] === walker.stride));
});

test('watched walker moves from home through its landings to the drain', () => {
  const race = createRace(9);
  assert.equal(walkerVisualPosition(race, 3), 3);
  stepRace(race);
  assert.equal(walkerVisualPosition(race, 3), 3);
  stepRace(race);
  assert.equal(walkerVisualPosition(race, 3), 6);
  stepRace(race);
  assert.equal(walkerVisualPosition(race, 3), 0);
  stepRace(race);
  assert.equal(walkerVisualPosition(race, 3), 0);
  assert.equal(walkerVisualPosition(race, 2), 8);
});

test('7: all walkers return on tick 7 and walker 3 has the requested path', () => {
  const race = runTo(7, 7);
  assert.deepEqual(race.walkers[2].landings, [3, 6, 2, 5, 1, 4, 0]);
  assert.ok(race.walkers.every((walker) => walker.drainTick === 7));
  assert.equal(activeCount(race), 0);
  assert.equal(primeEvidenceReached(race), true);
});

test('9: walkers 3 and 6 tie first, while walker 2 continues to tick 9', () => {
  const race = runTo(9, 3);
  assert.deepEqual(race.walkers[2].landings, [3, 6, 0]);
  assert.deepEqual(race.firstDrain, { tick: 3, winners: [3, 6] });
  assert.equal(race.walkers[1].drainTick, null);
  assert.equal(activeCount(race), 6);
  for (let i = 3; i < 9; i++) stepRace(race);
  assert.equal(race.walkers[1].drainTick, 9);
  assert.equal(activeCount(race), 0);
  assert.equal(primeEvidenceReached(race), false);
});

test('91: stride 13 wins at tick 7 and 7 × 13 is the factor pair', () => {
  const race = runTo(91, 7);
  assert.equal(race.firstDrain.tick, 7);
  assert.ok(race.firstDrain.winners.includes(13));
  assert.equal(91 / race.firstDrain.tick, 13);
  assert.ok(activeCount(race) > 0);
});

test('97: no return through tick 9, then all walkers drain at tick 97', () => {
  const race = runTo(97, 9);
  assert.equal(race.firstDrain, null);
  assert.equal(primeEvidenceReached(race), true);
  assert.equal(activeCount(race), 96);
  for (let i = 9; i < 97; i++) stepRace(race);
  assert.equal(race.firstDrain.tick, 97);
  assert.equal(activeCount(race), 0);
  assert.equal(primeEvidenceReached(race), true);
});

test('2: one walker remains after tick 1 and drains at tick 2', () => {
  const race = runTo(2, 1);
  assert.equal(activeCount(race), 1);
  assert.equal(primeEvidenceReached(race), true);
  stepRace(race);
  assert.deepEqual(race.walkers[0].landings, [1, 0]);
  assert.equal(activeCount(race), 0);
});

test('a hop may pass over zero, and walkers may share a landing', () => {
  const seven = runTo(7, 2);
  assert.deepEqual(seven.walkers[5].landings, [6, 5]);
  assert.equal(seven.walkers[5].drainTick, null);
  const eight = runTo(8, 2);
  assert.equal(eight.walkers[0].position, 2);
  assert.equal(eight.walkers[4].position, 2);
  assert.equal(eight.walkers[0].drainTick, null);
  assert.equal(eight.walkers[4].drainTick, null);
});

test('restart creates a clean tick, history, and drain state', () => {
  const old = runTo(9, 5);
  assert.ok(old.walkers.some((walker) => walker.drainTick !== null));
  const fresh = createRace(9);
  assert.equal(fresh.tick, 0);
  assert.equal(fresh.firstDrain, null);
  assert.ok(fresh.walkers.every((walker) => walker.landings.length === 0 && walker.drainTick === null));
});

test('the full simulation never advances beyond its N-tick return guard', () => {
  const race = runTo(9, 9);
  const lengths = race.walkers.map((walker) => walker.landings.length);
  for (let i = 0; i < 100; i++) stepRace(race);
  assert.equal(race.tick, 9);
  assert.deepEqual(race.walkers.map((walker) => walker.landings.length), lengths);
});

test('invalid numbers are rejected without rounding', () => {
  for (const input of ['', '1', '1.5', '-9', '3e5', 'abc', '9'.repeat(301)]) {
    assert.throws(() => parseWholeNumber(input));
  }
  assert.equal(parseWholeNumber('9007199254740993'), 9007199254740993n);
  assert.equal(parseWholeNumber('0'.repeat(20) + '97'), 97n);
  assert.throws(() => createRace(FULL_RACE_LIMIT + 1));
});

test('large-clock return and sampled landings use exact BigInt arithmetic', () => {
  const n = 9007199254740993n;
  assert.equal(exactReturnTick(n, 3n), 3002399751580331n);
  assert.equal(landingAt(n, n - 1n, 2n), n - 2n);
  assert.equal(INSPECTION_LANDING_LIMIT, 24);
  assert.throws(() => exactReturnTick(n, n));
});
