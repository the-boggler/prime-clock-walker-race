import { parseProofNumber } from './proof-math.js';
import { clearFreeRace, setFreeRace } from './free-race.js';
import { clearGhostComparison, setGhostComparison } from './free-ghost.js';
import { canAnimatePair } from './free-race-logic.js';

const form = document.getElementById('free-comparison-form');
const inputs = [document.getElementById('free-number-a'), document.getElementById('free-number-b')];
const error = document.getElementById('free-comparison-error');
const results = document.getElementById('free-comparison-results');
const summary = document.getElementById('free-comparison-summary');
let generation = 0;
let cancelActive = null;

function shortNumber(value) {
  const digits = value.toString();
  return digits.length <= 32 ? digits : `${digits.slice(0, 18)}…${digits.slice(-10)} (${digits.length} digits)`;
}

function analyzeInWorker(value) {
  let worker;
  let timeout;
  let finish = () => {};
  const promise = new Promise((resolve) => {
    let settled = false;
    finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      worker?.terminate();
      resolve(result);
    };
    try {
      worker = new Worker(new URL('./proof-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => finish(data.error ? { status: 'error', error: data.error } : data.result);
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ status: 'error', error: 'Background analysis is unavailable.' });
      };
      timeout = setTimeout(() => finish({ status: 'timeout' }), 2500);
      worker.postMessage({ jobId: 1, value: value.toString(), budgetMs: 2000 });
    } catch {
      finish({ status: 'error', error: 'Background analysis is unavailable in this browser.' });
    }
  });
  return { promise, cancel: () => finish({ status: 'cancelled' }) };
}

function resultCopy(value, result) {
  if (result.status === 'prime') {
    return ['Proven prime', 'No earlier return is possible. Every walker first drains together at tick N.', result.firstDrain, 'prime'];
  }
  if (result.status === 'composite' && result.firstDrain) {
    return ['Proven composite', `The first drain reveals the smallest prime factor: ${result.firstDrain} × ${value / BigInt(result.firstDrain)} = ${value}.`, result.firstDrain, 'composite'];
  }
  if (result.status === 'composite' && result.factor) {
    return ['Proven composite', `A factor of ${result.factor} was found. The earliest drain may be sooner, so its tick remains unknown.`, null, 'composite'];
  }
  if (result.status === 'composite') {
    return ['Proven composite', 'A compositeness witness was found, but no first drain tick was established.', null, 'composite'];
  }
  if (result.status === 'probable') {
    return ['Probably prime', 'Randomized checks passed. This is not a proof, and the exact first drain tick is unknown.', null, 'unknown'];
  }
  if (result.status === 'timeout') {
    return ['Inconclusive', 'The time limit ended before a reliable verdict or first drain tick was found.', null, 'unknown'];
  }
  return ['Analysis unavailable', result.error || 'The browser could not analyze this number.', null, 'unknown'];
}

function makeCard(value, index) {
  const card = document.createElement('article');
  card.className = 'free-result-card unknown';
  card.innerHTML = `<span>CLOCK ${index === 0 ? 'A' : 'B'}</span><strong class="free-result-number"></strong><h3>Waiting…</h3><p>Analysis will start shortly.</p><span class="free-result-tick">FIRST DRAIN TICK · —</span>`;
  const number = card.querySelector('.free-result-number');
  number.textContent = shortNumber(value);
  number.title = value.toString();
  results.append(card);
  return card;
}

async function runComparison() {
  const values = [];
  for (let index = 0; index < inputs.length; index++) {
    try {
      values.push(parseProofNumber(inputs[index].value));
    } catch (problem) {
      clearFreeRace();
      clearGhostComparison();
      cancelActive?.();
      cancelActive = null;
      generation++;
      results.replaceChildren();
      summary.textContent = '';
      error.textContent = `Number ${index === 0 ? 'A' : 'B'}: ${problem.message}`;
      error.hidden = false;
      inputs[index].setAttribute('aria-invalid', 'true');
      return;
    }
  }
  error.hidden = true;
  error.textContent = '';
  inputs.forEach((input, index) => {
    input.removeAttribute('aria-invalid');
    input.value = values[index].toString();
  });
  clearGhostComparison();
  setFreeRace(values);
  cancelActive?.();
  cancelActive = null;
  const currentGeneration = ++generation;
  results.replaceChildren();
  const cards = values.map(makeCard);
  summary.textContent = 'Checking both numbers with bounded work…';
  const analyses = [];
  for (let index = 0; index < values.length; index++) {
    cards[index].querySelector('h3').textContent = 'Analyzing…';
    cards[index].querySelector('p').textContent = 'Looking for the first return to zero.';
    const task = analyzeInWorker(values[index]);
    cancelActive = task.cancel;
    const result = await task.promise;
    if (currentGeneration !== generation) return;
    cancelActive = null;
    analyses.push(result);
    const [title, detail, firstDrain, kind] = resultCopy(values[index], result);
    cards[index].className = `free-result-card ${kind}`;
    cards[index].querySelector('h3').textContent = title;
    cards[index].querySelector('p').textContent = detail;
    cards[index].querySelector('.free-result-tick').textContent = `FIRST DRAIN TICK · ${firstDrain ?? 'unknown'}`;
  }
  if (analyses.every((result) => result.firstDrain)) {
    const [a, b] = analyses.map((result) => BigInt(result.firstDrain));
    summary.textContent = a === b ? `Both numbers first drain at tick ${a}.`
      : `Clock ${a > b ? 'A' : 'B'} first drains ${a > b ? a - b : b - a} ticks later than clock ${a > b ? 'B' : 'A'}.`;
  } else {
    summary.textContent = 'An exact comparison needs both first drain ticks. At least one remains unknown within the time limit.';
  }
  if (!canAnimatePair(values)) setGhostComparison(values, analyses);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runComparison();
});
for (const input of inputs) input.addEventListener('input', () => {
  error.hidden = true;
  error.textContent = '';
  input.removeAttribute('aria-invalid');
});

runComparison();
