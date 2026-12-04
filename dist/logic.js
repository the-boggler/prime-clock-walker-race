export const FULL_RACE_LIMIT = 100;
export const INSPECTION_LANDING_LIMIT = 24;
export const MAX_CLOCK_DIGITS = 300;

export function parseWholeNumber(value) {
  const input = String(value).trim();
  if (!/^\d+$/.test(input)) throw new Error('Enter a whole number using digits only.');
  const digits = input.replace(/^0+/, '') || '0';
  if (digits.length > MAX_CLOCK_DIGITS) throw new Error(`Enter at most ${MAX_CLOCK_DIGITS} digits for browser inspection.`);
  const n = BigInt(digits);
  if (n < 2n) throw new Error('N must be at least 2.');
  return n;
}

export function gcd(a, b) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

export function exactReturnTick(n, stride) {
  if (n < 2n || stride < 1n || stride >= n) {
    throw new Error('Choose a stride from 1 through N − 1.');
  }
  return n / gcd(n, stride);
}

export function landingAt(n, stride, tick) {
  if (tick < 1n) throw new Error('A landing starts at tick 1.');
  return (tick * stride) % n;
}

export function createRace(n, limit = FULL_RACE_LIMIT) {
  if (!Number.isSafeInteger(n) || n < 2 || n > limit) {
    throw new Error(`Full race supports N from 2 through ${limit}.`);
  }
  return {
    n,
    tick: 0,
    firstDrain: null,
    walkers: Array.from({ length: n - 1 }, (_, index) => ({
      stride: index + 1,
      position: 0,
      landings: [],
      drainTick: null
    }))
  };
}

export function stepRace(race) {
  if (race.tick >= race.n) return race;
  race.tick += 1;
  const drainedNow = [];
  for (const walker of race.walkers) {
    if (walker.drainTick !== null) continue;
    walker.position = (walker.position + walker.stride) % race.n;
    walker.landings.push(walker.position);
    if (walker.position === 0) {
      walker.drainTick = race.tick;
      drainedNow.push(walker.stride);
    }
  }
  if (race.firstDrain === null && drainedNow.length) {
    race.firstDrain = { tick: race.tick, winners: drainedNow };
  }
  return race;
}

export function activeCount(race) {
  return race.walkers.reduce((count, walker) => count + (walker.drainTick === null ? 1 : 0), 0);
}

export function walkerVisualPosition(race, stride) {
  const walker = race.walkers[stride - 1];
  if (!walker) throw new RangeError('Choose a walker on this clock.');
  if (walker.drainTick !== null) return 0;
  return race.tick === 0 ? walker.stride : walker.position;
}

export function primeEvidenceReached(race) {
  const threshold = Math.floor(Math.sqrt(race.n));
  return race.tick >= threshold && (race.firstDrain === null || race.firstDrain.tick > threshold);
}
