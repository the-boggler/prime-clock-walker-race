import { walkerVisualPosition } from './logic.js';
import { canAnimatePair, createFreeRace, freeRaceFinished, stepFreeRace, FREE_RACE_LIMIT } from './free-race-logic.js';

const root = document.getElementById('free-race');
const grid = document.getElementById('free-race-grid');
const fallback = document.getElementById('free-race-fallback');
const status = document.getElementById('free-race-status');
const controls = {
  start: document.getElementById('free-race-start'),
  pause: document.getElementById('free-race-pause'),
  step: document.getElementById('free-race-step'),
  restart: document.getElementById('free-race-restart'),
  duration: document.getElementById('free-race-duration')
};

let races = null;
let cards = [];
let watched = [];
let frame = null;
let running = false;
let nextTickAt = 0;

function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  running = false;
}

function buildCard(race, index) {
  const n = race.n;
  const card = document.createElement('article');
  card.className = `free-race-card free-race-card-${index === 0 ? 'a' : 'b'}`;
  card.innerHTML = `<div class="free-race-card-head"><span>CLOCK ${index === 0 ? 'A' : 'B'}</span><strong>${n}</strong><small>stones · ${n - 1} walkers</small></div><div class="free-race-stats"><div><span>CURRENT TICK</span><strong class="free-race-tick">0</strong></div><div><span>FIRST DRAIN</span><strong class="free-race-first">—</strong></div><div><span>IN THE DRAIN</span><strong class="free-race-drained">0 / ${n - 1}</strong></div></div><div class="free-race-ladder" role="group" aria-label="Clock ${index === 0 ? 'A' : 'B'}: ${n} stone ladder"></div><form class="free-race-watch" novalidate><label for="free-race-watch-${index}">WATCH WALKER <small>1–${n - 1}</small></label><div><input id="free-race-watch-${index}" type="text" inputmode="numeric" autocomplete="off" value="${watched[index]}" aria-label="Walker number on clock ${index === 0 ? 'A' : 'B'}"><button type="submit">Watch</button></div><p role="alert"></p></form><p class="free-race-path"></p>`;
  const ladder = card.querySelector('.free-race-ladder');
  for (let stone = n - 1; stone >= 0; stone--) {
    const rung = document.createElement('button');
    rung.type = 'button';
    rung.className = 'free-race-rung';
    rung.dataset.stone = String(stone);
    rung.innerHTML = `<span class="free-race-stone">${stone}</span><span class="free-race-ghosts"></span>`;
    ladder.append(rung);
  }
  const watchForm = card.querySelector('.free-race-watch');
  const watchInput = watchForm.querySelector('input');
  const watchError = watchForm.querySelector('p');
  ladder.addEventListener('click', (event) => {
    const rung = event.target.closest('[data-stone]');
    if (!rung || rung.dataset.stone === '0') return;
    watched[index] = Number(rung.dataset.stone);
    watchInput.value = String(watched[index]);
    watchInput.removeAttribute('aria-invalid');
    watchError.textContent = '';
    renderCard(index);
  });
  watchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = watchInput.value.trim();
    const stride = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(stride) || stride < 1 || stride >= n) {
      watchInput.setAttribute('aria-invalid', 'true');
      watchError.textContent = `Enter a whole number from 1 to ${n - 1}.`;
      return;
    }
    watched[index] = stride;
    watchInput.value = String(stride);
    watchInput.removeAttribute('aria-invalid');
    watchError.textContent = '';
    renderCard(index);
  });
  watchInput.addEventListener('input', () => {
    watchInput.removeAttribute('aria-invalid');
    watchError.textContent = '';
  });
  grid.append(card);
  return {
    ladder,
    tick: card.querySelector('.free-race-tick'),
    first: card.querySelector('.free-race-first'),
    drained: card.querySelector('.free-race-drained'),
    path: card.querySelector('.free-race-path')
  };
}

function renderCard(index) {
  const race = races[index];
  const ui = cards[index];
  const selected = watched[index];
  const position = walkerVisualPosition(race, selected);
  const walker = race.walkers[selected - 1];
  const buckets = new Map();
  for (const moving of race.walkers) {
    if (moving.drainTick !== null) continue;
    const stone = race.tick === 0 ? moving.stride : moving.position;
    if (!buckets.has(stone)) buckets.set(stone, []);
    buckets.get(stone).push(moving.stride);
  }
  for (const rung of ui.ladder.children) {
    const stone = Number(rung.dataset.stone);
    const occupants = buckets.get(stone) || [];
    const markers = stone === 0 && walker.drainTick !== null ? [selected] : occupants;
    rung.classList.toggle('drain', stone === 0);
    rung.classList.toggle('watched', stone === position);
    rung.setAttribute('aria-current', stone === position ? 'location' : 'false');
    rung.setAttribute('aria-label', `Stone ${stone}${stone === 0 ? ', drain' : ''}; ${occupants.length} moving walkers${stone === position ? `; watched walker ${selected} ${walker.drainTick === null ? 'is here' : 'drained here'}` : ''}`);
    rung.querySelector('.free-race-ghosts').innerHTML = markers.map((stride) => `<span class="free-race-ghost${stride === selected ? ' selected' : ''}${race.tick === 0 ? ' dim' : ''}">${stride}</span>`).join('');
  }
  const drained = race.walkers.filter((moving) => moving.drainTick !== null).length;
  ui.tick.textContent = String(race.tick);
  ui.first.textContent = race.firstDrain ? String(race.firstDrain.tick) : '—';
  ui.drained.textContent = `${drained} / ${race.n - 1}`;
  const landings = walker.landings;
  const recent = landings.length > 12 ? `… → ${landings.slice(-12).join(' → ')}` : landings.join(' → ');
  ui.path.textContent = `Walker ${selected}: ${recent || 'waiting at home'}${walker.drainTick === null ? '' : ` · drained at tick ${walker.drainTick}`}`;
  const rung = ui.ladder.querySelector(`[data-stone="${position}"]`);
  if (rung) ui.ladder.scrollTop += rung.getBoundingClientRect().top - ui.ladder.getBoundingClientRect().top - (ui.ladder.clientHeight - rung.clientHeight) / 2;
}

function render() {
  races.forEach((_, index) => renderCard(index));
  const finished = freeRaceFinished(races);
  const sharedTick = Math.max(...races.map((race) => race.tick));
  status.textContent = finished
    ? `Finished · A first drained at tick ${races[0].firstDrain.tick}; B at tick ${races[1].firstDrain.tick}.`
    : `${running ? 'Running' : 'Paused'} · shared tick ${sharedTick}`;
  controls.start.disabled = running || finished;
  controls.start.textContent = sharedTick === 0 ? 'Start' : 'Continue';
  controls.pause.disabled = !running;
  controls.step.disabled = finished;
}

function step() {
  if (freeRaceFinished(races)) return;
  stepFreeRace(races);
  if (freeRaceFinished(races)) stop();
  render();
}

function playFrame(now) {
  frame = null;
  if (!running) return;
  const interval = Number(controls.duration.value);
  let advanced = false;
  while (running && now >= nextTickAt && !freeRaceFinished(races)) {
    stepFreeRace(races);
    nextTickAt += interval;
    advanced = true;
  }
  if (freeRaceFinished(races)) stop();
  if (advanced) render();
  if (running) frame = requestAnimationFrame(playFrame);
}

function play() {
  if (!races || running || freeRaceFinished(races)) return;
  running = true;
  if (Number(controls.duration.value) === 1) {
    while (!freeRaceFinished(races)) stepFreeRace(races);
    stop();
    render();
    return;
  }
  nextTickAt = performance.now() + Number(controls.duration.value);
  frame = requestAnimationFrame(playFrame);
  render();
}

export function clearFreeRace() {
  stop();
  races = null;
  cards = [];
  grid.replaceChildren();
  root.hidden = true;
  fallback.hidden = true;
}

export function setFreeRace(values) {
  clearFreeRace();
  if (!canAnimatePair(values)) {
    fallback.textContent = `These clocks are too large to draw safely. Ladders and animation are limited to ${FREE_RACE_LIMIT} stones on each clock; the results above are analyzed without illustrating every walker.`;
    fallback.hidden = false;
    return;
  }
  races = createFreeRace(values);
  watched = races.map((race) => Math.min(3, race.n - 1));
  root.hidden = false;
  cards = races.map(buildCard);
  render();
  play();
}

controls.start.addEventListener('click', play);
controls.pause.addEventListener('click', () => { stop(); render(); });
controls.step.addEventListener('click', () => { stop(); step(); });
controls.restart.addEventListener('click', () => { if (races) setFreeRace(races.map((race) => BigInt(race.n))); });
controls.duration.addEventListener('change', () => {
  if (running) nextTickAt = performance.now() + Number(controls.duration.value);
});
