import { integerSqrt, parseProofNumber } from './proof-math.js';

const byId = (id) => document.getElementById(id);
const input = byId('proof-input');
const form = byId('proof-form');
const error = byId('proof-error');
const tickMs = byId('proof-tick-ms');
const budget = byId('proof-budget');
let current = null;
let result = null;
let worker = null;
let guard = null;
let jobId = 0;

function duration(ticks, milliseconds) {
  const total = ticks * BigInt(milliseconds);
  if (total < 1000n) return `${total} ms`;
  const units = [[31_557_600_000n, 'years'], [86_400_000n, 'days'], [3_600_000n, 'hours'], [60_000n, 'minutes'], [1000n, 'seconds']];
  for (const [unit, label] of units) {
    if (total >= unit) {
      const whole = total / unit;
      const decimal = total % unit * 10n / unit;
      return `${whole.toLocaleString()}${decimal && whole < 1000n ? `.${decimal}` : ''} ${whole === 1n && decimal === 0n ? label.slice(0, -1) : label}`;
    }
  }
  return `${total} ms`;
}

function setStatus(title, explanation, kind = '') {
  byId('proof-status').textContent = title;
  byId('proof-explanation').textContent = explanation;
  byId('proof-result').className = `proof-card proof-result ${kind}`;
}

function ratio(checked, horizon) {
  if (horizon <= 1n) return checked >= horizon ? 100 : 0;
  if (checked <= 0n) return 0;
  if (checked >= horizon) return 100;
  const bitsChecked = checked.toString(2).length;
  const bitsHorizon = horizon.toString(2).length;
  const approximate = Math.log2(Number(checked >> BigInt(Math.max(0, bitsChecked - 50)))) + Math.max(0, bitsChecked - 50);
  const total = Math.log2(Number(horizon >> BigInt(Math.max(0, bitsHorizon - 50)))) + Math.max(0, bitsHorizon - 50);
  return Math.min(100, Math.max(2, approximate / total * 100));
}

function renderBase() {
  const horizon = integerSqrt(current);
  byId('proof-horizon').textContent = horizon.toLocaleString();
  byId('proof-duration').textContent = duration(horizon, tickMs.value);
  const pace = tickMs.value === '1' ? '1 millisecond per tick (result only)' : `${tickMs.selectedOptions[0].textContent} per tick`;
  const tooLong = horizon * BigInt(tickMs.value) > 86_400_000n;
  byId('proof-duration-note').textContent = `At ${pace}. ${tooLong ? 'Full clock playback is impractical at this pace, so this page checks arithmetic without animating it.' : 'Playback time only; arithmetic runs separately.'}`;
  byId('proof-bar-end').textContent = `⌊√N⌋ = ${horizon.toLocaleString()}`;
  byId('proof-bar-fill').style.width = `${ratio(result ? BigInt(result.checkedThrough) : 0n, horizon)}%`;
  const checked = result ? BigInt(result.checkedThrough) : 0n;
  byId('proof-progress-label').textContent = checked > 0n ? `Ordered ticks checked through ${checked.toLocaleString()}` : 'No ticks checked yet';
}

function renderResult(data) {
  result = data;
  renderBase();
  const n = current;
  const horizon = BigInt(data.horizon);
  const checked = BigInt(data.checkedThrough);
  byId('proof-elapsed').textContent = `${data.elapsedMs.toLocaleString()} MS COMPUTE`;
  byId('proof-method').textContent = data.method;
  byId('proof-drain').textContent = 'Unknown';
  if (data.status === 'prime') {
    const proof = data.method === 'full clock check' ? `Every ordered tick through ${horizon.toLocaleString()} was checked.` : `Arithmetic proves no early drain exists; a literal clock check would reach tick ${horizon.toLocaleString()}.`;
    setStatus('Prime · proven', `${proof} Every walker first drains at tick ${n.toLocaleString()}. At this pace that first return would take ${duration(n, tickMs.value)}.`, '');
    byId('proof-drain').textContent = `tick ${n.toLocaleString()} · exact`;
  } else if (data.status === 'composite') {
    if (data.firstDrain) {
      const factor = BigInt(data.firstDrain);
      setStatus('Composite · proven', `The first drain is exactly tick ${factor.toLocaleString()}: ${factor.toLocaleString()} × ${(n / factor).toLocaleString()} = ${n.toLocaleString()}. The clock can stop there; at this pace that is ${duration(factor, tickMs.value)}.`, 'composite');
      byId('proof-drain').textContent = `tick ${factor.toLocaleString()} · first`;
    } else if (data.factor) {
      const factor = BigInt(data.factor);
      setStatus('Composite · proven', `A factor gives a verified drain at tick ${factor.toLocaleString()}: ${factor.toLocaleString()} × ${(n / factor).toLocaleString()} = ${n.toLocaleString()}. The first drain may be earlier; this search did not establish it.`, 'composite');
      byId('proof-drain').textContent = `tick ${factor.toLocaleString()} · verified, not first`;
    } else {
      setStatus('Composite · proven', `The arithmetic test found a compositeness witness. It did not find a factor within the ${Number(budget.value) / 1000}-second budget, so the first drain tick is still unknown.`, 'composite');
    }
  } else if (data.status === 'probable') {
    setStatus('Probable prime · unproven', `${data.method} found no compositeness witness. For this large number that is strong evidence, not an exact prime proof. A clock proof would require no drain through tick ${horizon.toLocaleString()}; only ordered ticks through ${checked.toLocaleString()} were checked.`, 'uncertain');
  } else {
    setStatus('Stopped · inconclusive', `The ${Number(budget.value) / 1000}-second compute budget ended. Ordered ticks were checked through ${checked.toLocaleString()}. The clock threshold is ${horizon.toLocaleString()}; no prime or composite verdict follows from this partial check.`, 'uncertain');
  }
  byId('proof-progress-copy').textContent = `Ordered clock ticks checked through ${checked.toLocaleString()} of ${horizon.toLocaleString()}. The glow uses a logarithmic scale. The arithmetic result is reported separately from this clock path.`;
}

function stopWorker() {
  if (worker) worker.terminate();
  if (guard) clearTimeout(guard);
  worker = null;
  guard = null;
}

function analyze() {
  let n;
  try { n = parseProofNumber(input.value); }
  catch (problem) {
    stopWorker();
    jobId++;
    current = null;
    result = null;
    error.textContent = problem.message;
    error.hidden = false;
    byId('proof-horizon').textContent = '—';
    byId('proof-duration').textContent = '—';
    byId('proof-drain').textContent = '—';
    byId('proof-method').textContent = '—';
    byId('proof-bar-fill').style.width = '0%';
    byId('proof-progress-label').textContent = 'No ticks checked yet';
    setStatus('Enter a valid number', problem.message, 'uncertain');
    return;
  }
  error.hidden = true;
  stopWorker();
  current = n;
  result = null;
  renderBase();
  byId('proof-elapsed').textContent = 'CHECKING…';
  byId('proof-drain').textContent = '—';
  byId('proof-method').textContent = '—';
  setStatus('Checking arithmetic…', `The exact clock threshold is tick ${integerSqrt(n).toLocaleString()}. Testing small factors, then a faster primality screen within the time limit.`);
  const thisJob = ++jobId;
  const started = performance.now();
  worker = new Worker('./proof-worker.js', { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.jobId !== thisJob) return;
    stopWorker();
    if (data.error) { setStatus('Analysis stopped', data.error, 'uncertain'); return; }
    renderResult(data.result);
  };
  worker.onerror = () => { if (thisJob !== jobId) return; stopWorker(); setStatus('Analysis stopped', 'The browser could not run the arithmetic worker. Try a smaller number or reload the page.', 'uncertain'); };
  worker.postMessage({ jobId: thisJob, value: n.toString(), budgetMs: Number(budget.value) });
  guard = setTimeout(() => {
    if (thisJob !== jobId) return;
    stopWorker();
    renderResult({ status: 'timeout', firstDrain: null, factor: null, checkedThrough: '0', horizon: integerSqrt(n).toString(), elapsedMs: Math.round(performance.now() - started), method: 'browser time guard' });
  }, Number(budget.value) + 500);
}

form.addEventListener('submit', (event) => { event.preventDefault(); analyze(); });
for (const button of document.querySelectorAll('[data-number]')) button.addEventListener('click', () => { input.value = button.dataset.number; analyze(); });
tickMs.addEventListener('change', () => { if (current) { renderBase(); if (result) renderResult(result); } });
analyze();
