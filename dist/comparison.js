import { primeEvidenceReached, walkerVisualPosition } from './logic.js';
import { COMPARISON_CLOCKS, COMPARISON_LADDER_LIMIT, createComparison, stepComparison, comparisonTick, comparisonMovingCount, firstDrainTick, isPrimeClock, isDemonstrationPair } from './compare-logic.js';

const $ = (id) => document.getElementById(id);
const grid = $('compare-grid');
const pairForm = $('compare-pair-form');
const primeSelect = $('compare-prime');
const compositeSelect = $('compare-composite');
const outcome = $('compare-outcome');
const controls = {
  tick: $('compare-tick'), status: $('compare-status'),
  start: $('compare-start'), pause: $('compare-pause'), step: $('compare-step'),
  restart: $('compare-restart'), duration: $('compare-duration')
};

let races = createComparison();
let selected = races.map((race) => Math.min(13, race.n - 1));
let timer = null;
let running = false;
let nextTickAt = 0;
const cards = [];

function buildCards() {
  grid.replaceChildren();
  cards.length = 0;
  races.forEach((race, index) => {
    const n = race.n;
    const card = document.createElement('article');
    card.className = `compare-card${index === 0 ? ' prime-card' : ''}`;
    card.setAttribute('aria-label', `${n} stone comparison clock`);
    const minimumStride = index === 0 ? 2 : 1;
    card.innerHTML = `<div class="compare-card-head"><span>${index === 0 ? 'LEFT / PRIME' : 'RIGHT / COMPOSITE'}</span><strong>${n}</strong><small>stones · ${n - 1} walkers</small></div><div class="compare-verdict" aria-live="polite">Waiting for the first return.</div><div class="compare-card-stats"><div class="compare-local-tick"><span>CURRENT TICK</span><strong>0</strong></div><div class="compare-first-return"><span>FIRST DRAIN TICK</span><strong>—</strong></div></div><div class="compare-body"><div class="compare-ladder" role="group" aria-label="${n} stone vertical ladder"></div><div class="compare-side"><div class="compare-evidence" aria-live="polite"></div><div class="compare-drain"><div class="compare-drain-title">0<br><small>DRAIN</small></div><div class="compare-drain-total">0 / ${n - 1}</div><div class="compare-drain-list">No arrivals yet.</div></div></div></div><form class="compare-watch" novalidate><label for="compare-watch-${n}">WATCH WALKER <small>${minimumStride}–${n - 1}</small></label><div class="compare-watch-entry"><input id="compare-watch-${n}" type="text" inputmode="numeric" autocomplete="off" value="${selected[index]}" aria-label="Walker number on the ${n}-stone ladder"><button type="submit">Watch</button></div><p class="compare-watch-error" role="alert"></p></form><div class="compare-history" aria-live="polite"></div>`;
    const ladder = card.querySelector('.compare-ladder');
    for (let rung = n - 1; rung >= 0; rung--) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'compare-rung';
      button.dataset.rung = String(rung);
      button.disabled = index === 0 && rung === 1;
      ladder.append(button);
    }
    ladder.addEventListener('click', (event) => {
      const button = event.target.closest('[data-rung]');
      if (!button || button.disabled || button.dataset.rung === '0') return;
      selected[index] = Number(button.dataset.rung);
      watchInput.value = String(selected[index]);
      watchInput.removeAttribute('aria-invalid');
      watchError.textContent = '';
      renderCard(index);
    });
    const watchForm = card.querySelector('.compare-watch');
    const watchInput = watchForm.querySelector('input');
    const watchError = watchForm.querySelector('.compare-watch-error');
    watchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const raw = watchInput.value.trim();
      const stride = /^\d+$/.test(raw) ? Number(raw) : NaN;
      if (!Number.isSafeInteger(stride) || stride < minimumStride || stride >= n) {
        watchInput.setAttribute('aria-invalid', 'true');
        watchError.textContent = `Enter a whole number from ${minimumStride} to ${n - 1}.`;
        return;
      }
      watchInput.removeAttribute('aria-invalid');
      watchError.textContent = '';
      selected[index] = stride;
      watchInput.value = String(stride);
      renderCard(index);
    });
    watchInput.addEventListener('input', () => {
      watchInput.removeAttribute('aria-invalid');
      watchError.textContent = '';
    });
    grid.append(card);
    cards.push({ card, ladder, verdict: card.querySelector('.compare-verdict'), localTick: card.querySelector('.compare-local-tick strong'), firstReturn: card.querySelector('.compare-first-return strong'), evidence: card.querySelector('.compare-evidence'), drainTotal: card.querySelector('.compare-drain-total'), drainList: card.querySelector('.compare-drain-list'), history: card.querySelector('.compare-history') });
    ladder.scrollTop = ladder.scrollHeight;
  });
}

function revealWatchedWalker(index) {
  const race = races[index];
  const rungNumber = walkerVisualPosition(race, selected[index]);
  const { ladder } = cards[index];
  const rung = ladder.querySelector(`[data-rung="${rungNumber}"]`);
  if (!rung) return;
  ladder.scrollTop += rung.getBoundingClientRect().top - ladder.getBoundingClientRect().top - (ladder.clientHeight - rung.clientHeight) / 2;
}

function renderCard(index) {
  const race = races[index];
  const ui = cards[index];
  const watchedPosition = walkerVisualPosition(race, selected[index]);
  const watchedIsActive = race.walkers[selected[index] - 1].drainTick === null;
  ui.card.classList.toggle('frozen', race.firstDrain !== null && race.firstDrain.tick < race.n);
  const buckets = new Map();
  for (const walker of race.walkers) {
    if (walker.drainTick !== null) continue;
    const position = race.tick === 0 ? walker.stride : walker.position;
    if (!buckets.has(position)) buckets.set(position, []);
    buckets.get(position).push(walker.stride);
  }
  for (const rung of ui.ladder.children) {
    const number = Number(rung.dataset.rung);
    const occupants = buckets.get(number) || [];
    const markers = number === 0 && !watchedIsActive ? [selected[index]] : occupants;
    rung.classList.toggle('zero', number === 0);
    rung.classList.toggle('chosen', number === watchedPosition);
    rung.classList.toggle('lit', race.tick > 0 && watchedIsActive && number === watchedPosition);
    rung.setAttribute('aria-current', number === watchedPosition ? 'location' : 'false');
    rung.setAttribute('aria-label', `${number === 0 ? 'Stone 0, drain' : `Home stone ${number}, walker ${number}; ${occupants.length} undrained ghosts here${occupants.length ? `: ${occupants.join(', ')}` : ''}`}${number === watchedPosition ? `; watched walker ${selected[index]} ${watchedIsActive ? 'is here' : 'drained here'}` : ''}`);
    rung.innerHTML = `<span class="compare-rung-number">${number}</span><span class="compare-rung-track">${markers.map((stride) => `<span class="compare-ghost${race.tick === 0 ? ' dim' : ''}${stride === selected[index] ? ' selected' : ''}">${stride}</span>`).join('')}</span>`;
  }
  const drained = race.walkers.filter((walker) => walker.drainTick !== null);
  ui.localTick.textContent = String(race.tick);
  ui.firstReturn.textContent = race.firstDrain ? String(race.firstDrain.tick) : '—';
  const threshold = Math.floor(Math.sqrt(race.n));
  const progress = Math.min(race.tick, threshold) / threshold * 100;
  const drainPercent = Math.round(drained.length / (race.n - 1) * 100);
  const earlyDrain = race.firstDrain && race.firstDrain.tick < race.n;
  const label = earlyDrain ? 'Composite proven by drain' : primeEvidenceReached(race) ? 'Prime proven by no drain' : 'No drain observed yet';
  const explanation = earlyDrain
    ? `First drain on tick ${race.firstDrain.tick} proves ${race.firstDrain.tick} × ${race.n / race.firstDrain.tick} = ${race.n}.`
    : primeEvidenceReached(race)
      ? `No ghost drained through tick ${threshold}; every possible small factor is ruled out.`
      : `No ghost has landed on zero yet. Check through tick ${threshold}.`;
  ui.evidence.className = `compare-evidence ${earlyDrain ? 'composite' : primeEvidenceReached(race) ? 'proven' : 'pending'}`;
  ui.evidence.innerHTML = `<span class="evidence-label">EARLY RETURN CHECK</span><strong>${label}</strong><p>${explanation}</p><div class="evidence-meter"><span style="width:${progress}%"></span></div><small>${Math.min(race.tick, threshold)} / ${threshold} check ticks · ${drainPercent}% of walkers in drain</small>`;
  ui.drainTotal.textContent = `${drained.length} / ${race.n - 1} arrived`;
  if (!drained.length) ui.drainList.textContent = 'No arrivals yet.';
  else {
    const groups = new Map();
    for (const walker of drained) {
      if (!groups.has(walker.drainTick)) groups.set(walker.drainTick, []);
      groups.get(walker.drainTick).push(walker.stride);
    }
    ui.drainList.innerHTML = [...groups].sort((a, b) => a[0] - b[0]).map(([tick, strides]) => `<div class="compare-drain-group"><strong>TICK ${tick}</strong><span>${strides.join(', ')}</span></div>`).join('');
  }
  if (race.firstDrain && race.firstDrain.tick < race.n) {
    const tick = race.firstDrain.tick;
    ui.verdict.innerHTML = `<strong>${tick} × ${race.n / tick} = ${race.n}</strong><span>Each tick is one hop. Walkers ${race.firstDrain.winners.join(', ')} first reach the drain after ${tick} ticks; that count reveals the smallest prime factor. This ladder freezes here; ${races[0].n} continues.</span>`;
    ui.verdict.className = 'compare-verdict factor';
  } else if (primeEvidenceReached(race)) {
    ui.verdict.innerHTML = `<strong>Prime: no early return is possible.</strong><span>Checked through tick ${Math.floor(Math.sqrt(race.n))}.${race.firstDrain ? ` All walkers drained at tick ${race.firstDrain.tick}.` : ' Walkers continue.'}</span>`;
    ui.verdict.className = 'compare-verdict prime';
  } else {
    ui.verdict.textContent = 'Waiting for the first return.';
    ui.verdict.className = 'compare-verdict';
  }
  const walker = race.walkers[selected[index] - 1];
  ui.history.innerHTML = `<strong>WALKER ${walker.stride} · HOP LENGTH ${walker.stride} · ${walker.landings.length} LANDINGS${walker.drainTick === null ? '' : ` · DRAIN TICK ${walker.drainTick}`}</strong><span>${walker.landings.length ? walker.landings.join(', ') : 'No landings yet. Its dim ghost is at home.'}</span>`;
  revealWatchedWalker(index);
}

function render() {
  races.forEach((_, index) => renderCard(index));
  const tick = comparisonTick(races);
  const active = comparisonMovingCount(races);
  controls.tick.textContent = String(tick);
  controls.status.textContent = active === 0 ? 'Both results shown' : running ? 'Playing together' : tick === 0 ? 'Ready to start' : 'Paused';
  controls.start.disabled = running || active === 0;
  controls.start.textContent = tick === 0 ? 'Start' : 'Continue';
  controls.pause.disabled = tick === 0 || active === 0;
  controls.pause.textContent = running ? 'Pause' : 'Resume';
  controls.step.disabled = active === 0;
  const [prime, composite] = races;
  outcome.textContent = prime.firstDrain
    ? `Prime ${prime.n} first drained at tick ${prime.firstDrain.tick}; composite ${composite.n} first drained at tick ${composite.firstDrain.tick}. The prime took ${prime.firstDrain.tick - composite.firstDrain.tick} more ticks.`
    : composite.firstDrain
      ? `Composite ${composite.n} first drained at tick ${composite.firstDrain.tick}. Prime ${prime.n} is still moving without a drain.`
      : `Watch for the first drain: composite ${composite.n} will stop when it appears; prime ${prime.n} keeps going.`;
}

function stop() {
  if (timer !== null) cancelAnimationFrame(timer);
  timer = null;
  running = false;
}

function step() {
  if (comparisonMovingCount(races) === 0) return;
  stepComparison(races);
  if (comparisonMovingCount(races) === 0) stop();
  render();
}

function schedule() {
  if (timer !== null) cancelAnimationFrame(timer);
  if (!running) return;
  if (Number(controls.duration.value) === 1) {
    while (comparisonTick(races) < Math.max(...races.map((race) => race.n)) && comparisonMovingCount(races) > 0) {
      stepComparison(races);
    }
    stop();
    render();
    return;
  }
  nextTickAt = performance.now() + Number(controls.duration.value);
  timer = requestAnimationFrame(playFrame);
}

function playFrame(now) {
  timer = null;
  if (!running) return;
  let advanced = false;
  const interval = Number(controls.duration.value);
  while (running && now >= nextTickAt && comparisonTick(races) < Math.max(...races.map((race) => race.n)) && comparisonMovingCount(races) > 0) {
    stepComparison(races);
    nextTickAt += interval;
    advanced = true;
  }
  if (comparisonMovingCount(races) === 0 || comparisonTick(races) >= Math.max(...races.map((race) => race.n))) stop();
  if (advanced) render();
  if (running) timer = requestAnimationFrame(playFrame);
}

controls.start.addEventListener('click', () => {
  if (comparisonMovingCount(races) === 0 || running) return;
  if (comparisonTick(races) === 0) step();
  running = true;
  schedule();
  render();
});
controls.pause.addEventListener('click', () => {
  if (comparisonTick(races) === 0 || comparisonMovingCount(races) === 0) return;
  running = !running;
  if (running) schedule(); else if (timer !== null) { cancelAnimationFrame(timer); timer = null; }
  render();
});
controls.step.addEventListener('click', () => { if (running) stop(); step(); });
controls.restart.addEventListener('click', () => {
  resetRace(races.map((race) => race.n));
});
controls.duration.addEventListener('change', schedule);

function resetRace(pair) {
  stop();
  races = createComparison(pair);
  selected = races.map((race) => Math.min(13, race.n - 1));
  buildCards();
  render();
}

function fillComposites() {
  const prime = Number(primeSelect.value);
  const previous = Number(compositeSelect.value);
  compositeSelect.replaceChildren();
  for (let n = 4; n <= COMPARISON_LADDER_LIMIT; n++) {
    if (!isDemonstrationPair(prime, n)) continue;
    const option = document.createElement('option');
    option.value = String(n);
    option.textContent = `${n} · first drain tick ${firstDrainTick(n)}`;
    compositeSelect.append(option);
  }
  compositeSelect.value = String(isDemonstrationPair(prime, previous) ? previous : isDemonstrationPair(prime, COMPARISON_CLOCKS[1]) ? COMPARISON_CLOCKS[1] : Number(compositeSelect.options[0].value));
}

for (let n = 3; n <= COMPARISON_LADDER_LIMIT; n++) {
  if (!isPrimeClock(n)) continue;
  const option = document.createElement('option');
  option.value = String(n);
  option.textContent = `${n} stones`;
  primeSelect.append(option);
}
primeSelect.value = String(COMPARISON_CLOCKS[0]);
fillComposites();
primeSelect.addEventListener('change', fillComposites);
pairForm.addEventListener('submit', (event) => {
  event.preventDefault();
  resetRace([Number(primeSelect.value), Number(compositeSelect.value)]);
});

buildCards();
render();
