import { createRace, stepRace, activeCount, primeEvidenceReached } from './logic.js';

export const COMPARISON_CLOCKS = [97, 143];
export const COMPARISON_LADDER_LIMIT = 150;

export function createComparison() {
  return COMPARISON_CLOCKS.map((n) => createRace(n, COMPARISON_LADDER_LIMIT));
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

