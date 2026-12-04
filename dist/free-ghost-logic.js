import { exactReturnTick, landingAt } from './logic.js';

export const GHOST_SAMPLE_SIZE = 24n;
export const GHOST_WINDOW_SIZE = 7n;

export function suggestedGhostStride(n, analysis) {
  if (analysis?.status === 'composite') {
    const factor = analysis.firstDrain ?? analysis.factor;
    if (factor) return n / BigInt(factor);
  }
  return n > 3n ? 3n : 1n;
}

export function createGhostPath(n, stride) {
  if (n < 2n || stride < 1n || stride >= n) throw new RangeError('Choose a walker from 1 through N − 1.');
  return { n, stride, tick: 0n, position: stride, returnTick: exactReturnTick(n, stride), recent: [], jumpedFrom: null };
}

export function stepGhostPath(path) {
  if (path.tick >= path.returnTick) return path;
  path.tick += 1n;
  path.position = landingAt(path.n, path.stride, path.tick);
  path.jumpedFrom = null;
  path.recent.push(path.position);
  if (path.recent.length > 12) path.recent.shift();
  return path;
}

export function jumpGhostToDrain(path) {
  if (path.tick >= path.returnTick) return path;
  path.jumpedFrom = path.tick;
  path.tick = path.returnTick;
  path.position = 0n;
  return path;
}

export function visibleGhostStones(path) {
  if (path.n <= GHOST_WINDOW_SIZE + 1n) {
    return Array.from({ length: Number(path.n - 1n) }, (_, index) => path.n - 1n - BigInt(index));
  }
  const center = path.position === 0n ? path.n - 1n : path.position;
  const half = GHOST_WINDOW_SIZE / 2n;
  let low = center > half ? center - half : 1n;
  const maxLow = path.n - GHOST_WINDOW_SIZE;
  if (low > maxLow) low = maxLow;
  return Array.from({ length: Number(GHOST_WINDOW_SIZE) }, (_, index) => low + GHOST_WINDOW_SIZE - 1n - BigInt(index));
}
