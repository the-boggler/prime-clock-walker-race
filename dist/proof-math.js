export const MAX_INPUT_DIGITS = 300;
export const TRIAL_LIMIT = 10_000n;
export const RANDOM_ROUNDS = 32;
export const U64_LIMIT = 1n << 64n;

// These seven bases are sufficient for every unsigned 64-bit integer.
const U64_BASES = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];

export function parseProofNumber(value) {
  const raw = String(value).trim();
  if (!/^\d+$/.test(raw)) throw new Error('Enter a whole number using digits only.');
  const digits = raw.replace(/^0+/, '') || '0';
  if (digits.length > MAX_INPUT_DIGITS) throw new Error(`Enter at most ${MAX_INPUT_DIGITS} digits for browser analysis.`);
  const n = BigInt(digits);
  if (n < 2n) throw new Error('N must be at least 2.');
  return n;
}

export function integerSqrt(n) {
  if (n < 0n) throw new Error('Square root needs a nonnegative integer.');
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  while (true) {
    const next = (x + n / x) >> 1n;
    if (next >= x) return x;
    x = next;
  }
}

export function gcdBig(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

export function modularPower(base, exponent, modulus) {
  let result = 1n;
  base %= modulus;
  while (exponent) {
    if (exponent & 1n) result = result * base % modulus;
    base = base * base % modulus;
    exponent >>= 1n;
  }
  return result;
}

export function passesStrongTest(n, base) {
  base %= n;
  if (base === 0n) return true;
  let d = n - 1n;
  let shifts = 0;
  while ((d & 1n) === 0n) { d >>= 1n; shifts++; }
  let x = modularPower(base, d, n);
  if (x === 1n || x === n - 1n) return true;
  for (let i = 1; i < shifts; i++) {
    x = x * x % n;
    if (x === n - 1n) return true;
  }
  return false;
}

export function trialForFirstDrain(n, horizon, deadline = Infinity, now = () => performance.now()) {
  if (horizon < 2n) return { factor: null, checkedThrough: horizon, complete: true, timedOut: false };
  if (n % 2n === 0n) return { factor: 2n, checkedThrough: 2n, complete: false, timedOut: false };
  const end = horizon < TRIAL_LIMIT ? horizon : TRIAL_LIMIT;
  let checkedThrough = 2n;
  for (let divisor = 3n; divisor <= end; divisor += 2n) {
    if (divisor % 256n === 1n && now() > deadline) {
      return { factor: null, checkedThrough, complete: false, timedOut: true };
    }
    if (n % divisor === 0n) return { factor: divisor, checkedThrough: divisor, complete: false, timedOut: false };
    checkedThrough = divisor;
  }
  return { factor: null, checkedThrough: end, complete: end === horizon, timedOut: false };
}

export function randomBase(n, randomValues = (bytes) => crypto.getRandomValues(bytes)) {
  const span = n - 3n; // 2 through n − 2, inclusive.
  const byteCount = Math.ceil(span.toString(2).length / 8);
  const ceiling = 1n << BigInt(byteCount * 8);
  const cutoff = ceiling - ceiling % span;
  while (true) {
    const bytes = randomValues(new Uint8Array(byteCount));
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) + BigInt(byte);
    if (value < cutoff) return 2n + value % span;
  }
}

export function primalityScreen(n, deadline = Infinity, now = () => performance.now(), chooseBase = randomBase) {
  if (n === 2n || n === 3n) return { status: 'prime', rounds: 0 };
  if (n % 2n === 0n) return { status: 'composite', rounds: 0 };
  if (n < U64_LIMIT) {
    for (const base of U64_BASES) {
      if (now() > deadline) return { status: 'timeout', rounds: 0 };
      if (!passesStrongTest(n, base)) return { status: 'composite', rounds: 0 };
    }
    return { status: 'prime', rounds: 0 };
  }
  for (let round = 0; round < RANDOM_ROUNDS; round++) {
    if (now() > deadline) return { status: 'timeout', rounds: round };
    if (!passesStrongTest(n, chooseBase(n))) return { status: 'composite', rounds: round + 1 };
  }
  return { status: 'probable', rounds: RANDOM_ROUNDS };
}

export function pollardFactor(n, deadline, now = () => performance.now()) {
  if (n % 2n === 0n) return 2n;
  let seed = 1n;
  while (now() < deadline) {
    const c = seed++;
    let x = 2n, y = 2n, divisor = 1n, iterations = 0;
    const advance = (value) => (value * value + c) % n;
    while (divisor === 1n) {
      x = advance(x);
      y = advance(advance(y));
      const difference = x > y ? x - y : y - x;
      divisor = gcdBig(difference, n);
      if (++iterations % 256 === 0 && now() >= deadline) return null;
    }
    if (divisor !== n) return divisor;
  }
  return null;
}

export function analyzeProofNumber(n, budgetMs = 2000, now = () => performance.now(), chooseBase = randomBase) {
  const started = now();
  const deadline = started + budgetMs;
  const horizon = integerSqrt(n);
  const trial = trialForFirstDrain(n, horizon, deadline, now);
  if (trial.factor) return { status: 'composite', firstDrain: trial.factor, factor: trial.factor, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: 'ordered division' };
  if (trial.complete) return { status: 'prime', firstDrain: n, factor: null, checkedThrough: horizon, horizon, elapsedMs: Math.round(now() - started), method: 'full clock check' };
  if (trial.timedOut) return { status: 'timeout', firstDrain: null, factor: null, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: 'ordered division' };
  const screen = primalityScreen(n, deadline, now, chooseBase);
  if (screen.status === 'prime') return { status: 'prime', firstDrain: n, factor: null, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: 'deterministic 64-bit test' };
  if (screen.status === 'probable') return { status: 'probable', firstDrain: null, factor: null, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: `${screen.rounds} random Miller–Rabin rounds` };
  if (screen.status === 'timeout') return { status: 'timeout', firstDrain: null, factor: null, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: 'Miller–Rabin' };
  const factor = pollardFactor(n, deadline, now);
  return { status: 'composite', firstDrain: null, factor: factor ? (factor < n / factor ? factor : n / factor) : null, checkedThrough: trial.checkedThrough, horizon, elapsedMs: Math.round(now() - started), method: factor ? 'Miller–Rabin + Pollard rho' : 'Miller–Rabin; factor search stopped' };
}
