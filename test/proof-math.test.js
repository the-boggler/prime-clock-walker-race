import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeProofNumber, integerSqrt, parseProofNumber, primalityScreen, trialForFirstDrain } from '../dist/proof-math.js';

test('exact clock thresholds and first drains for acceptance numbers', () => {
  const cases = [
    [2n, 1n, 'prime', 2n],
    [7n, 2n, 'prime', 7n],
    [9n, 3n, 'composite', 3n],
    [91n, 9n, 'composite', 7n],
    [97n, 9n, 'prime', 97n],
    [143n, 11n, 'composite', 11n],
  ];
  for (const [n, horizon, status, firstDrain] of cases) {
    const result = analyzeProofNumber(n);
    assert.equal(result.horizon, horizon, String(n));
    assert.equal(result.status, status, String(n));
    assert.equal(result.firstDrain, firstDrain, String(n));
  }
});

test('large input remains exact and can prove composite at tick 3', () => {
  const n = parseProofNumber('1423486340639375834624732323497475863');
  const result = analyzeProofNumber(n);
  assert.equal(result.horizon, 1193099468040856950n);
  assert.equal(result.firstDrain, 3n);
  assert.equal(n % result.firstDrain, 0n);
});

test('integer square root handles boundaries without floating point', () => {
  const root = 10n ** 50n + 123n;
  assert.equal(integerSqrt(root * root - 1n), root - 1n);
  assert.equal(integerSqrt(root * root), root);
  assert.equal(integerSqrt(root * root + 1n), root);
});

test('input rejects fractions, negatives, small values, and oversized values', () => {
  for (const value of ['1', '0', '-7', '7.0', '3e4', 'x', '9'.repeat(301)]) {
    assert.throws(() => parseProofNumber(value), Error, value);
  }
  assert.equal(parseProofNumber(' 00097 '), 97n);
});

test('64-bit screen proves a large prime exactly and a witness proves composite', () => {
  assert.equal(primalityScreen(2305843009213693951n).status, 'prime');
  assert.equal(primalityScreen(2305843009213693953n).status, 'composite');
});

test('a bounded ordered check never calls a partial scan a prime proof', () => {
  const n = 2305843009213693951n;
  const trial = trialForFirstDrain(n, integerSqrt(n));
  assert.equal(trial.complete, false);
  assert.equal(trial.factor, null);
  assert.equal(trial.checkedThrough, 10000n);
});

test('a large candidate is labeled probable, and exhausted work stays inconclusive', () => {
  const mersenne127 = (1n << 127n) - 1n;
  assert.equal(analyzeProofNumber(mersenne127, 2000, () => 0, () => 2n).status, 'probable');
  const hardComposite = 1000003n * 1000033n;
  assert.equal(analyzeProofNumber(hardComposite, -1, () => 0).status, 'timeout');
});
