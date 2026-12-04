import { createGhostPath, GHOST_SAMPLE_SIZE, jumpGhostToDrain, stepGhostPath, suggestedGhostStride, visibleGhostStones } from './free-ghost-logic.js';

const root = document.getElementById('free-ghost');
const grid = document.getElementById('free-ghost-grid');
const fallback = document.getElementById('free-race-fallback');
const status = document.getElementById('free-ghost-status');
const controls = {
  start: document.getElementById('free-ghost-start'),
  pause: document.getElementById('free-ghost-pause'),
  step: document.getElementById('free-ghost-step'),
  restart: document.getElementById('free-ghost-restart'),
  jump: document.getElementById('free-ghost-jump'),
  duration: document.getElementById('free-ghost-duration')
};

let paths = null;
let cards = [];
let sampleLimit = GHOST_SAMPLE_SIZE;
let frame = null;
let running = false;
let nextTickAt = 0;

function shortNumber(value) {
  const digits = value.toString();
  return digits.length <= 18 ? digits : `${digits.slice(0, 10)}…${digits.slice(-5)}`;
}

function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  running = false;
}

function finished() {
  return paths.every((path) => path.tick === path.returnTick);
}

function sampleEnded() {
  return paths.every((path) => path.tick >= path.returnTick || path.tick >= sampleLimit);
}

function buildCard(path, index) {
  const label = index === 0 ? 'A' : 'B';
  const card = document.createElement('article');
  card.className = `free-ghost-card free-ghost-card-${label.toLowerCase()}`;
  card.innerHTML = `<div class="free-ghost-card-head"><span>CLOCK ${label}</span><strong class="free-ghost-number"></strong><small>ONE WATCHED GHOST</small></div><div class="free-ghost-stats"><div><span>LANDING TICK</span><strong class="free-ghost-tick">0</strong></div><div><span>THIS GHOST DRAINS AT</span><strong class="free-ghost-return"></strong></div></div><div class="free-ghost-ladder" role="img"></div><p class="free-ghost-position"></p><form class="free-ghost-watch" novalidate><label for="free-ghost-watch-${index}">WATCH WALKER <small>stride 1 through N − 1</small></label><div><input id="free-ghost-watch-${index}" type="text" inputmode="numeric" autocomplete="off" maxlength="300" aria-label="Walker number on clock ${label}"><button type="submit">Watch</button></div><p role="alert"></p></form><p class="free-ghost-path"></p>`;
  const number = card.querySelector('.free-ghost-number');
  number.textContent = shortNumber(path.n);
  number.title = path.n.toString();
  const watchForm = card.querySelector('.free-ghost-watch');
  const input = watchForm.querySelector('input');
  const error = watchForm.querySelector('p');
  input.value = path.stride.toString();
  watchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!/^\d+$/.test(raw) || raw.length > 300) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = 'Enter a whole-number walker stride.';
      return;
    }
    const stride = BigInt(raw);
    if (stride < 1n || stride >= paths[index].n) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = 'Choose a walker from 1 through N − 1.';
      return;
    }
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    const strides = paths.map((current) => current.stride);
    strides[index] = stride;
    restart(strides);
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  });
  grid.append(card);
  return {
    ladder: card.querySelector('.free-ghost-ladder'),
    tick: card.querySelector('.free-ghost-tick'),
    returnTick: card.querySelector('.free-ghost-return'),
    position: card.querySelector('.free-ghost-position'),
    path: card.querySelector('.free-ghost-path'),
    input
  };
}

function renderCard(index) {
  const path = paths[index];
  const ui = cards[index];
  const fragment = document.createDocumentFragment();
  for (const stone of visibleGhostStones(path)) {
    const rung = document.createElement('div');
    rung.className = `free-ghost-rung${stone === path.position ? ' watched' : ''}`;
    rung.setAttribute('aria-hidden', 'true');
    const number = document.createElement('span');
    number.className = 'free-ghost-stone';
    number.textContent = shortNumber(stone);
    number.title = stone.toString();
    rung.append(number);
    if (stone === path.position) {
      const ghost = document.createElement('span');
      ghost.className = 'free-ghost-marker';
      ghost.textContent = shortNumber(path.stride);
      ghost.title = `Walker ${path.stride}`;
      rung.append(ghost);
    }
    fragment.append(rung);
  }
  const drain = document.createElement('div');
  drain.className = `free-ghost-rung drain${path.position === 0n ? ' watched' : ''}`;
  drain.setAttribute('aria-hidden', 'true');
  drain.innerHTML = '<span class="free-ghost-stone">0 · DRAIN</span>';
  if (path.position === 0n) {
    const ghost = document.createElement('span');
    ghost.className = 'free-ghost-marker';
    ghost.textContent = shortNumber(path.stride);
    ghost.title = `Walker ${path.stride}`;
    drain.append(ghost);
  }
  fragment.append(drain);
  ui.ladder.replaceChildren(fragment);
  ui.ladder.setAttribute('aria-label', `Clock ${index === 0 ? 'A' : 'B'}: walker ${path.stride} at stone ${path.position} on tick ${path.tick}; seven nearby stones shown; drain at zero`);
  ui.tick.textContent = path.tick.toString();
  ui.tick.title = path.tick.toString();
  ui.returnTick.textContent = path.returnTick.toString();
  ui.returnTick.title = path.returnTick.toString();
  ui.position.textContent = path.tick === 0n
    ? `Walker ${shortNumber(path.stride)} waits on its home stone.`
    : path.position === 0n
      ? `Walker ${shortNumber(path.stride)} landed in the drain.`
      : `Walker ${shortNumber(path.stride)} landed on stone ${shortNumber(path.position)}.`;
  ui.path.textContent = path.jumpedFrom !== null
    ? `Jumped from tick ${shortNumber(path.jumpedFrom)} to this ghost’s exact drain tick. Intermediate landings were skipped.`
    : `Recent landings: ${path.recent.length ? path.recent.map(shortNumber).join(' → ') : 'none yet'}`;
}

function render() {
  paths.forEach((_, index) => renderCard(index));
  status.textContent = finished()
    ? 'Both watched ghosts reached zero.'
    : sampleEnded()
      ? `Paused after a ${sampleLimit}-tick sample. Continue for up to 24 more landings.`
      : running ? 'Playing one ghost on each clock.' : 'Paused. Step or continue the watched paths.';
  controls.start.disabled = running || finished();
  controls.pause.disabled = !running;
  controls.step.disabled = finished();
  controls.jump.disabled = finished();
}

function advance() {
  for (const path of paths) if (path.tick < path.returnTick && path.tick < sampleLimit) stepGhostPath(path);
}

function step() {
  if (!paths || finished()) return;
  if (sampleEnded()) sampleLimit += GHOST_SAMPLE_SIZE;
  advance();
  render();
}

function playFrame(now) {
  frame = null;
  if (!running) return;
  const interval = Number(controls.duration.value);
  let advanced = false;
  while (running && now >= nextTickAt && !sampleEnded()) {
    advance();
    nextTickAt += interval;
    advanced = true;
  }
  if (sampleEnded()) stop();
  if (advanced || !running) render();
  if (running) frame = requestAnimationFrame(playFrame);
}

function play() {
  if (!paths || running || finished()) return;
  if (sampleEnded()) sampleLimit += GHOST_SAMPLE_SIZE;
  running = true;
  if (Number(controls.duration.value) === 1) {
    while (!sampleEnded()) advance();
    stop();
    render();
    return;
  }
  nextTickAt = performance.now() + Number(controls.duration.value);
  frame = requestAnimationFrame(playFrame);
  render();
}

function restart(strides = paths.map((path) => path.stride)) {
  if (!paths) return;
  stop();
  paths = paths.map((path, index) => createGhostPath(path.n, strides[index]));
  sampleLimit = GHOST_SAMPLE_SIZE;
  cards.forEach((card, index) => { card.input.value = paths[index].stride.toString(); });
  render();
  play();
}

export function clearGhostComparison() {
  stop();
  paths = null;
  cards = [];
  grid.replaceChildren();
  root.hidden = true;
}

export function setGhostComparison(values, analyses) {
  clearGhostComparison();
  paths = values.map((n, index) => createGhostPath(n, suggestedGhostStride(n, analyses[index])));
  sampleLimit = GHOST_SAMPLE_SIZE;
  root.hidden = false;
  fallback.hidden = true;
  cards = paths.map(buildCard);
  render();
  play();
}

controls.start.addEventListener('click', play);
controls.pause.addEventListener('click', () => { stop(); render(); });
controls.step.addEventListener('click', () => { stop(); step(); });
controls.restart.addEventListener('click', () => restart());
controls.jump.addEventListener('click', () => {
  if (!paths) return;
  stop();
  paths.forEach(jumpGhostToDrain);
  render();
});
controls.duration.addEventListener('change', () => {
  if (running) nextTickAt = performance.now() + Number(controls.duration.value);
});
