import {
  FULL_RACE_LIMIT, INSPECTION_LANDING_LIMIT, MAX_CLOCK_DIGITS, parseWholeNumber,
  exactReturnTick, landingAt, createRace, stepRace, activeCount, walkerVisualPosition,
  primeEvidenceReached
} from './logic.js';

const $ = (id) => document.getElementById(id);
const els = {
  clockForm: $('clock-form'), numberInput: $('number-input'), inputError: $('input-error'),
  raceControls: $('race-controls'), raceView: $('race-view'), inspectionView: $('inspection-view'),
  start: $('start-button'), pause: $('pause-button'), step: $('step-button'), restart: $('restart-button'),
  tickDuration: $('tick-duration'), tick: $('tick-value'), active: $('active-value'),
  status: $('race-status'), reveal: $('reveal'), revealTitle: $('reveal-title'), revealCopy: $('reveal-copy'),
  ring: $('ring-stage'), historyWindow: $('history-window'), historyTrack: $('history-track'),
  historyPage: $('history-page'), historyJumpForm: $('history-jump-form'), historyJump: $('history-jump'),
  historyJumpRange: $('history-jump-range'), historyJumpError: $('history-jump-error'),
  historyPrev: $('history-prev'), historyNext: $('history-next'),
  ringScroll: $('ring-scroll'), ladderView: $('ladder-view'), ladderSteps: $('ladder-steps'),
  ladderButton: $('ladder-button'), ringButton: $('ring-button'), drainTotal: $('drain-total'), drainList: $('drain-list'),
  hint: $('clock-hint'), strideForm: $('stride-form'), strideInput: $('stride-input'), strideError: $('stride-error'),
  returnTick: $('return-tick'), returnFormula: $('return-formula'), inspectCount: $('inspection-count'),
  inspectLandings: $('inspection-landings'), inspectStep: $('inspect-step'), inspectReset: $('inspect-reset')
};

let n = 7n;
let race = createRace(7);
let selectedStride = 3;
let running = false;
let timer = null;
let nextTickAt = 0;
let inspectionStride = 1n;
let inspectionTick = 0n;
let inspectionHistory = [];
let inspectionReturn = null;
let viewMode = 'ladder';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function showError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function stopTimer() {
  if (timer !== null) cancelAnimationFrame(timer);
  timer = null;
  running = false;
}

function scheduleTimer() {
  if (!running) return;
  if (timer !== null) cancelAnimationFrame(timer);
  if (Number(els.tickDuration.value) === 1) {
    while (race.tick < race.n && activeCount(race) > 0) stepRace(race);
    stopTimer();
    renderRace();
    return;
  }
  nextTickAt = performance.now() + Number(els.tickDuration.value);
  timer = requestAnimationFrame(playFrame);
}

function playFrame(now) {
  timer = null;
  if (!running) return;
  let advanced = false;
  const interval = Number(els.tickDuration.value);
  while (now >= nextTickAt && race.tick < race.n && activeCount(race) > 0) {
    stepRace(race);
    nextTickAt += interval;
    advanced = true;
  }
  if (activeCount(race) === 0 || race.tick >= race.n) stopTimer();
  if (advanced) renderRace();
  if (running) timer = requestAnimationFrame(playFrame);
}

function resetRace() {
  stopTimer();
  race = createRace(Number(n));
  selectedStride = Math.min(3, race.n - 1);
  els.historyJump.value = String(selectedStride);
  els.historyJumpRange.textContent = `1–${race.n - 1}`;
  els.historyJump.removeAttribute('aria-invalid');
  showError(els.historyJumpError, '');
  buildHistoryCards();
  buildLadder();
  if (viewMode === 'ring') buildRing();
  renderRace();
  scrollHistoryTo(selectedStride, false);
}

function setClock(value) {
  let next;
  try { next = parseWholeNumber(value); }
  catch (error) { showError(els.inputError, error.message); return; }
  showError(els.inputError, '');
  stopTimer();
  n = next;
  els.numberInput.value = n.toString();
  const full = n <= BigInt(FULL_RACE_LIMIT);
  els.raceControls.hidden = !full;
  els.raceView.hidden = !full;
  els.inspectionView.hidden = full;
  for (const button of document.querySelectorAll('[data-preset]')) {
    button.classList.toggle('active', button.dataset.preset === n.toString());
  }
  if (full) resetRace();
  else {
    inspectionStride = 1n;
    els.strideInput.value = '1';
    setInspectionStride('1');
  }
}

function tickOnce() {
  if (activeCount(race) === 0) return;
  stepRace(race);
  renderRace();
}

function startRace() {
  if (activeCount(race) === 0) return;
  if (race.tick === 0) tickOnce();
  running = true;
  scheduleTimer();
  renderControls();
}

function renderControls() {
  const done = activeCount(race) === 0;
  els.start.disabled = running || done;
  els.start.textContent = race.tick === 0 ? 'Start' : 'Continue';
  els.pause.disabled = race.tick === 0 || done;
  els.pause.textContent = running ? 'Pause' : 'Resume';
  els.step.disabled = done;
}

function ringDimensions() {
  const dense = race.n > 9;
  const width = els.ring.clientWidth;
  const mobile = window.innerWidth <= 700;
  return {
    radius: width * (dense ? .38 : mobile ? .34 : .27),
    historyRadius: width * .39,
    dense
  };
}

function polar(index, radius) {
  const angle = -Math.PI / 2 + 2 * Math.PI * index / race.n;
  const center = els.ring.clientWidth / 2;
  return { x: center + Math.cos(angle) * radius, y: center + Math.sin(angle) * radius };
}

function buildRing() {
  const dense = race.n > 9;
  els.ring.classList.toggle('dense', dense);
  // The class may change the stage width, so measure after applying it.
  const measured = ringDimensions();
  const actualRadius = measured.radius;
  const actualHistoryRadius = measured.historyRadius;
  els.ring.style.setProperty('--orbit-diameter', `${actualRadius * 2}px`);
  els.ring.replaceChildren();
  const center = document.createElement('div');
  center.className = 'ring-center';
  center.innerHTML = `<span class="center-label">THE CLOCK</span><strong>${race.n}</strong><small>stones · zero is the drain</small>`;
  els.ring.append(center);
  for (let i = 0; i < race.n; i++) {
    const stone = document.createElement('button');
    stone.type = 'button';
    stone.className = `stone${i === 0 ? ' drain' : ''}`;
    stone.dataset.stone = String(i);
    stone.textContent = String(i);
    const point = polar(i, actualRadius);
    stone.style.left = `${point.x}px`;
    stone.style.top = `${point.y}px`;
    els.ring.append(stone);
    if (i > 0 && !dense) {
      const card = document.createElement('div');
      card.className = 'orbit-history';
      card.dataset.history = String(i);
      const cardPoint = polar(i, actualHistoryRadius);
      card.style.left = `${cardPoint.x}px`;
      card.style.top = `${cardPoint.y}px`;
      els.ring.append(card);
    }
  }
}

function walkerStatus(walker) {
  return walker.drainTick === null ? 'active' : `drained on tick ${walker.drainTick}`;
}

function buildLadder() {
  els.ladderView.classList.toggle('dense', race.n > 9);
  els.ladderSteps.replaceChildren();
  for (let stoneNumber = race.n - 1; stoneNumber >= 0; stoneNumber--) {
    const rung = document.createElement('button');
    rung.type = 'button';
    rung.className = 'ladder-rung';
    rung.dataset.ladderStone = String(stoneNumber);
    els.ladderSteps.append(rung);
  }
  els.ladderSteps.scrollTop = els.ladderSteps.scrollHeight;
}

function renderLadder() {
  const watchedPosition = walkerVisualPosition(race, selectedStride);
  const watchedIsActive = race.walkers[selectedStride - 1].drainTick === null;
  const buckets = new Map();
  for (const walker of race.walkers) {
    if (walker.drainTick !== null) continue;
    const visualPosition = race.tick === 0 ? walker.stride : walker.position;
    const bucket = buckets.get(visualPosition) || [];
    bucket.push(walker.stride);
    buckets.set(visualPosition, bucket);
  }
  for (const rung of els.ladderSteps.children) {
    const position = Number(rung.dataset.ladderStone);
    const occupants = buckets.get(position) || [];
    const markers = position === 0 && !watchedIsActive ? [selectedStride] : occupants;
    const home = position > 0 ? race.walkers[position - 1] : null;
    rung.classList.toggle('lit', race.tick > 0 && watchedIsActive && position === watchedPosition);
    rung.classList.toggle('watched-rung', position === watchedPosition);
    rung.classList.toggle('has-selected', position === watchedPosition);
    rung.classList.toggle('zero-rung', position === 0);
    rung.setAttribute('aria-current', position === watchedPosition ? 'location' : 'false');
    rung.setAttribute('aria-label', race.tick === 0 && position > 0
      ? `Stone ${position}, dim home marker for walker ${position}; no landing counted yet${position === watchedPosition ? '; watched ghost is here' : ''}`
      : `Stone ${position}${position === 0 ? ', drain' : `, home of walker ${position}`}; ${occupants.length} active walker${occupants.length === 1 ? '' : 's'} here${occupants.length ? ': ' + occupants.join(', ') : ''}${position === watchedPosition ? `; watched walker ${selectedStride} ${watchedIsActive ? 'is here' : 'drained here'}` : ''}`);
    rung.innerHTML = `<span class="rung-number">${position}</span><span class="rung-track"><span class="rung-lights">${markers.map((stride) => `<span class="walker-light${race.tick === 0 ? ' ghost' : ''}${stride === selectedStride ? ' selected' : ''}">${stride}</span>`).join('')}</span></span>${home && race.n <= 9 ? `<span class="rung-history"><strong>W${position} · ${home.landings.length} landings${home.drainTick === null ? '' : ` · drain t${home.drainTick}`}</strong><span>${escapeHtml(historyText(home))}</span></span>` : ''}`;
  }
  const watchedRung = els.ladderSteps.querySelector(`[data-ladder-stone="${watchedPosition}"]`);
  if (watchedRung) {
    els.ladderSteps.scrollTop += watchedRung.getBoundingClientRect().top - els.ladderSteps.getBoundingClientRect().top
      - (els.ladderSteps.clientHeight - watchedRung.clientHeight) / 2;
  }
  const drained = race.walkers.filter((walker) => walker.drainTick !== null);
  els.drainTotal.textContent = `${drained.length} / ${race.n - 1} arrived`;
  if (!drained.length) {
    els.drainList.textContent = 'No walkers have landed here yet.';
  } else {
    const byTick = new Map();
    for (const walker of drained) {
      const group = byTick.get(walker.drainTick) || [];
      group.push(walker.stride);
      byTick.set(walker.drainTick, group);
    }
    els.drainList.innerHTML = [...byTick].sort((a, b) => a[0] - b[0]).map(([tick, strides]) => `<div class="drain-group"><strong>TICK ${tick}</strong><div>${strides.map((stride) => `<span class="drain-walker${stride === selectedStride ? ' selected' : ''}">${stride}</span>`).join('')}</div></div>`).join('');
  }
}

function historyText(walker) {
  return walker.landings.length ? walker.landings.join(', ') : 'No landings yet';
}

function renderRing() {
  const buckets = new Map();
  for (const walker of race.walkers) {
    if (walker.drainTick !== null) continue;
    const visualPosition = race.tick === 0 ? walker.stride : walker.position;
    const bucket = buckets.get(visualPosition) || [];
    bucket.push(walker.stride);
    buckets.set(visualPosition, bucket);
  }
  for (const stone of els.ring.querySelectorAll('.stone')) {
    const index = Number(stone.dataset.stone);
    stone.classList.toggle('selected', index === selectedStride);
    stone.setAttribute('aria-pressed', index === selectedStride ? 'true' : 'false');
    stone.setAttribute('aria-label', index === 0 ? 'Stone 0, the drain' : `Home stone ${index}, walker ${index}, ${walkerStatus(race.walkers[index - 1])}`);
  }
  for (const card of els.ring.querySelectorAll('.orbit-history')) {
    const stride = Number(card.dataset.history);
    const walker = race.walkers[stride - 1];
    card.classList.toggle('selected', stride === selectedStride);
    card.innerHTML = `<strong>W${stride} · ${walker.landings.length} landings${walker.drainTick === null ? '' : ` · <em>drain t${walker.drainTick}</em>`}</strong>${escapeHtml(historyText(walker))}`;
  }
  for (const old of els.ring.querySelectorAll('.occupancy, .walker-marker')) old.remove();
  const { radius } = ringDimensions();
  for (const [position, strides] of buckets) {
    const point = polar(position, radius + (race.n > 9 ? 19 : 29));
    const angle = -Math.PI / 2 + 2 * Math.PI * position / race.n;
    strides.forEach((stride, index) => {
      const marker = document.createElement('span');
      marker.className = `walker-marker${race.tick === 0 ? ' ghost' : ''}${stride === selectedStride ? ' selected-marker' : ''}`;
      marker.textContent = String(stride);
      marker.title = `Walker ${stride}`;
      marker.setAttribute('aria-hidden', 'true');
      const tangentOffset = (index - (strides.length - 1) / 2) * (race.n > 9 ? 16 : 21);
      marker.style.left = `${point.x - Math.sin(angle) * tangentOffset}px`;
      marker.style.top = `${point.y + Math.cos(angle) * tangentOffset}px`;
      els.ring.append(marker);
    });
  }
}

function renderReveal() {
  els.reveal.className = 'reveal';
  if (race.firstDrain && race.firstDrain.tick < race.n) {
    const { tick, winners } = race.firstDrain;
    els.reveal.classList.add('factor');
    els.reveal.querySelector('.reveal-kicker').textContent = `FIRST DRAIN · TICK ${tick}`;
    els.revealTitle.textContent = `${tick} × ${race.n / tick} = ${race.n}`;
    els.revealCopy.textContent = `Each tick is one hop. Walkers ${winners.join(', ')} reached zero together after ${tick} ticks; that count reveals the smallest prime factor. A first-returning stride need not equal the other factor. The remaining walkers keep moving.`;
  } else if (primeEvidenceReached(race)) {
    els.reveal.classList.add('prime');
    els.reveal.querySelector('.reveal-kicker').textContent = `CHECKED THROUGH TICK ${Math.floor(Math.sqrt(race.n))}`;
    els.revealTitle.textContent = 'Prime: no early return is possible.';
    els.revealCopy.textContent = race.firstDrain
      ? `No walker drained through ⌊√${race.n}⌋ = ${Math.floor(Math.sqrt(race.n))}. First drain: tick ${race.firstDrain.tick}. Tied walkers: ${race.firstDrain.winners.join(', ')}.`
      : `No walker drained through ⌊√${race.n}⌋ = ${Math.floor(Math.sqrt(race.n))}. Every walker keeps moving toward its return.`;
  } else {
    els.reveal.querySelector('.reveal-kicker').textContent = 'WHAT TO WATCH';
    els.revealTitle.textContent = 'The first return tells a story.';
    els.revealCopy.textContent = 'A walker disappears only when a hop lands exactly on the drain. Step or start to see the first return.';
  }
}

function buildHistoryCards() {
  els.historyTrack.innerHTML = race.walkers.map((walker) => `<article class="history-card" data-history-stride="${walker.stride}"><div class="history-card-top"><span>W${walker.stride}</span><strong>Walker ${walker.stride}</strong></div><div class="history-card-status"></div><p class="history-card-meta"></p><div class="history-card-path"></div></article>`).join('');
}

function renderHistories() {
  for (const card of els.historyTrack.children) {
    const walker = race.walkers[Number(card.dataset.historyStride) - 1];
    card.querySelector('.history-card-status').textContent = walker.drainTick === null ? 'STILL MOVING' : `DRAINED · TICK ${walker.drainTick}`;
    card.querySelector('.history-card-meta').textContent = `Home stone ${walker.stride} · stride ${walker.stride} · ${walker.landings.length} landing${walker.landings.length === 1 ? '' : 's'}`;
    card.querySelector('.history-card-path').textContent = historyText(walker);
  }
  els.historyPage.textContent = `${selectedStride} / ${race.n - 1}`;
  els.historyPrev.disabled = selectedStride === 1;
  els.historyNext.disabled = selectedStride === race.n - 1;
}

function scrollHistoryTo(stride) {
  els.historyWindow.scrollTo({
    left: (stride - 1) * els.historyWindow.clientWidth,
    behavior: 'auto'
  });
}

function renderRace() {
  const active = activeCount(race);
  els.tick.textContent = String(race.tick);
  els.active.innerHTML = `${active} <small>/ ${race.n - 1}</small>`;
  els.status.textContent = active === 0 ? 'All walkers drained' : running ? 'Walkers moving' : race.tick === 0 ? 'Ready to start' : 'Paused · walkers remain';
  els.hint.textContent = viewMode === 'ladder'
    ? 'The ladder follows the watched ghost. Tap a home stone or choose a walker to follow another path.'
    : race.n > 9 && window.innerWidth <= 700 ? 'Scroll the ring, tap a home stone, or use the roster below.' : 'Tap any home stone to inspect its walker.';
  renderReveal();
  if (viewMode === 'ladder') renderLadder(); else renderRing();
  renderHistories();
  renderControls();
}

function selectWalker(stride) {
  if (!Number.isSafeInteger(stride) || stride < 1 || stride >= race.n) return;
  selectedStride = stride;
  els.historyJump.value = String(stride);
  els.historyJump.removeAttribute('aria-invalid');
  showError(els.historyJumpError, '');
  if (viewMode === 'ladder') renderLadder(); else renderRing();
  renderHistories();
  scrollHistoryTo(stride, true);
}

function setView(mode) {
  if (mode === viewMode) return;
  viewMode = mode;
  els.ladderView.hidden = mode !== 'ladder';
  els.ringScroll.hidden = mode !== 'ring';
  els.ladderButton.setAttribute('aria-pressed', String(mode === 'ladder'));
  els.ringButton.setAttribute('aria-pressed', String(mode === 'ring'));
  if (mode === 'ring') buildRing();
  renderRace();
}

function setInspectionStride(value) {
  const input = String(value).trim();
  if (!/^\d+$/.test(input)) { showError(els.strideError, 'Enter a whole number using digits only.'); return; }
  if (input.replace(/^0+/, '').length > MAX_CLOCK_DIGITS) { showError(els.strideError, `Enter at most ${MAX_CLOCK_DIGITS} digits.`); return; }
  const stride = BigInt(input);
  if (stride < 1n || stride >= n) { showError(els.strideError, 'Choose a stride from 1 through N − 1.'); return; }
  showError(els.strideError, '');
  inspectionStride = stride;
  inspectionReturn = exactReturnTick(n, stride);
  els.strideInput.value = stride.toString();
  inspectionTick = 0n;
  inspectionHistory = [];
  renderInspection();
}

function renderInspection() {
  els.returnTick.textContent = inspectionReturn.toString();
  els.returnFormula.textContent = `${n} ÷ gcd(${n}, ${inspectionStride}) = ${inspectionReturn}`;
  els.inspectCount.textContent = `${inspectionHistory.length} / ${INSPECTION_LANDING_LIMIT}`;
  els.inspectLandings.textContent = inspectionHistory.length ? inspectionHistory.join(', ') : 'No landings yet.';
  els.inspectStep.disabled = inspectionHistory.length >= INSPECTION_LANDING_LIMIT || inspectionTick >= inspectionReturn;
  els.inspectStep.textContent = inspectionTick >= inspectionReturn ? 'Stride drained' : 'Next landing';
}

els.clockForm.addEventListener('submit', (event) => { event.preventDefault(); setClock(els.numberInput.value); });
for (const button of document.querySelectorAll('[data-preset]')) button.addEventListener('click', () => setClock(button.dataset.preset));
els.start.addEventListener('click', startRace);
els.pause.addEventListener('click', () => {
  if (running) stopTimer();
  else if (race.tick > 0 && activeCount(race) > 0) { running = true; scheduleTimer(); }
  renderRace();
});
els.step.addEventListener('click', () => { stopTimer(); tickOnce(); });
els.restart.addEventListener('click', resetRace);
els.tickDuration.addEventListener('change', scheduleTimer);
els.ring.addEventListener('click', (event) => {
  const stone = event.target.closest('[data-stone]');
  if (stone) selectWalker(Number(stone.dataset.stone));
});
els.ladderSteps.addEventListener('click', (event) => {
  const rung = event.target.closest('[data-ladder-stone]');
  if (rung) selectWalker(Number(rung.dataset.ladderStone));
});
els.ladderButton.addEventListener('click', () => setView('ladder'));
els.ringButton.addEventListener('click', () => setView('ring'));
els.historyPrev.addEventListener('click', () => selectWalker(selectedStride - 1));
els.historyNext.addEventListener('click', () => selectWalker(selectedStride + 1));
els.historyJumpForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const raw = els.historyJump.value.trim();
  const stride = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(stride) || stride < 1 || stride >= race.n) {
    els.historyJump.setAttribute('aria-invalid', 'true');
    showError(els.historyJumpError, `Enter a whole number from 1 to ${race.n - 1}.`);
    return;
  }
  selectWalker(stride);
});
els.historyJump.addEventListener('input', () => {
  els.historyJump.removeAttribute('aria-invalid');
  showError(els.historyJumpError, '');
});
els.historyWindow.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    selectWalker(selectedStride + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
let historyScrollTimer = null;
els.historyWindow.addEventListener('scroll', () => {
  if (historyScrollTimer !== null) clearTimeout(historyScrollTimer);
  historyScrollTimer = setTimeout(() => {
    const page = Math.round(els.historyWindow.scrollLeft / Math.max(1, els.historyWindow.clientWidth)) + 1;
    if (page !== selectedStride) selectWalker(page);
  }, 140);
});
els.strideForm.addEventListener('submit', (event) => { event.preventDefault(); setInspectionStride(els.strideInput.value); });
els.inspectStep.addEventListener('click', () => {
  if (inspectionTick >= inspectionReturn || inspectionHistory.length >= INSPECTION_LANDING_LIMIT) return;
  inspectionTick += 1n;
  inspectionHistory.push(landingAt(n, inspectionStride, inspectionTick).toString());
  renderInspection();
});
els.inspectReset.addEventListener('click', () => { inspectionTick = 0n; inspectionHistory = []; renderInspection(); });
window.addEventListener('resize', () => { if (n <= BigInt(FULL_RACE_LIMIT) && viewMode === 'ring') { buildRing(); renderRing(); } });

setClock('7');
