import { createRace, stepRace } from './logic.js';

export const FREE_RACE_LIMIT = 150n;

export function canAnimatePair(values) {
  return values.length === 2 && values.every((value) => typeof value === 'bigint' && value >= 2n && value <= FREE_RACE_LIMIT);
}

export function createFreeRace(values) {
  if (!canAnimatePair(values)) throw new RangeError('Both clocks must have 2–150 stones to draw the race.');
  return values.map((value) => createRace(Number(value), Number(FREE_RACE_LIMIT)));
}

export function stepFreeRace(races) {
  for (const race of races) if (race.firstDrain === null) stepRace(race);
  return races;
}

export function freeRaceFinished(races) {
  return races.every((race) => race.firstDrain !== null);
}
