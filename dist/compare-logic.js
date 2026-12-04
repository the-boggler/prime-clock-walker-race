import { createRace, stepRace, activeCount, primeEvidenceReached } from './logic.js';

export const COMPARISON_CLOCKS = [97, 143];
export const COMPARISON_LADDER_LIMIT = 150;

export function firstDrainTick(n) {
  if (!Number.isInteger(n) || n < 2 || n > COMPARISON_LADDER_LIMIT) throw new RangeError('Clock must have 2–150 stones.');
  for (let factor = 2; factor * factor <= n; factor++) {
    if (n % factor === 0) return factor;
  }
  return n;
}

export function isPrimeClock(n) {
  return Number.isInteger(n) && n >= 2 && n <= COMPARISON_LADDER_LIMIT && firstDrainTick(n) === n;
}

export function isDemonstrationPair(prime, composite) {
  return isPrimeClock(prime) && Number.isInteger(composite) && composite >= 4 && composite <= COMPARISON_LADDER_LIMIT
    && firstDrainTick(composite) < composite && firstDrainTick(composite) < prime;
}

export function createComparison([prime, composite] = COMPARISON_CLOCKS) {
  if (!isDemonstrationPair(prime, composite)) throw new RangeError('Choose a prime and a composite that drains earlier.');
  return [prime, composite].map((n) => createRace(n, COMPARISON_LADDER_LIMIT));
}

export function stepComparison(races) {
  for (const race of races) {
    if (!stoppedAtFirstDrain(race) && activeCount(race) > 0) stepRace(race);
  }
  return races;
}

export function stoppedAtFirstDrain(race) {
  return race.firstDrain !== null && race.firstDrain.tick < race.n;
}

export function comparisonTick(races) {
  return Math.max(...races.map((race) => race.tick));
}

export function comparisonActiveCount(races) {
  return races.reduce((total, race) => total + activeCount(race), 0);
}

export function comparisonMovingCount(races) {
  return races.reduce((total, race) => total + (stoppedAtFirstDrain(race) ? 0 : activeCount(race)), 0);
}

export function allVerdictsProven(races) {
  return races.every((race) => race.firstDrain?.tick < race.n || primeEvidenceReached(race));
}

