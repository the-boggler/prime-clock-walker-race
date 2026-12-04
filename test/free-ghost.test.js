import test from 'node:test';
import assert from 'node:assert/strict';
import { createGhostPath, GHOST_SAMPLE_SIZE, jumpGhostToDrain, stepGhostPath, suggestedGhostStride, visibleGhostStones } from '../dist/free-ghost-logic.js';

test('large composite chooses a witness walker without building every walker', () => {
  const n = 100000000000000000000000000000003n * 3n;
  const stride = suggestedGhostStride(n, { status: 'composite', firstDrain: '3' });
  const path = createGhostPath(n, stride);
  assert.equal(path.returnTick, 3n);
  stepGhostPath(path);
  stepGhostPath(path);
  stepGhostPath(path);
  assert.deepEqual(path.recent, [stride, stride * 2n, 0n]);
  assert.equal(path.position, 0n);
});

test('a large prime ghost samples a bounded ladder window and can jump to its exact drain', () => {
  const path = createGhostPath(151n, suggestedGhostStride(151n, { status: 'prime' }));
  for (let tick = 0n; tick < GHOST_SAMPLE_SIZE; tick++) stepGhostPath(path);
  assert.equal(path.tick, 24n);
  assert.equal(path.position, 72n);
  assert.equal(path.returnTick, 151n);
  assert.deepEqual(visibleGhostStones(path), [75n, 74n, 73n, 72n, 71n, 70n, 69n]);
  jumpGhostToDrain(path);
  assert.equal(path.tick, 151n);
  assert.equal(path.position, 0n);
  assert.equal(path.jumpedFrom, 24n);
  assert.equal(visibleGhostStones(path).length, 7);
});

test('a 300-digit clock still keeps only twelve recent landings and seven visible stones', () => {
  const path = createGhostPath(BigInt('9'.repeat(300)), 7n);
  for (let tick = 0n; tick < GHOST_SAMPLE_SIZE; tick++) stepGhostPath(path);
  assert.equal(path.tick, 24n);
  assert.equal(path.recent.length, 12);
  assert.equal(visibleGhostStones(path).length, 7);
});
