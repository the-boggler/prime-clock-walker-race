import { exactReturnTick, landingAt } from './logic.js';

function drawExample(n) {
  const ring = document.getElementById(`ring-example-${n}`);
  const drainTick = Number(exactReturnTick(BigInt(n), 3n));
  const landings = Array.from({ length: drainTick }, (_, index) =>
    Number(landingAt(BigInt(n), 3n, BigInt(index + 1))));
  const visitTick = new Map(landings.map((stone, index) => [stone, index + 1]));
  const stones = new Map();

  const orbit = document.createElement('div');
  orbit.className = 'example-orbit';
  orbit.setAttribute('aria-hidden', 'true');
  ring.append(orbit);

  const center = document.createElement('div');
  center.className = 'example-ring-center';
  center.innerHTML = `<span>WALKER 3</span><strong>+3</strong><small>drains at tick ${drainTick}</small>`;
  center.setAttribute('aria-hidden', 'true');
  ring.append(center);

  for (let stone = 0; stone < n; stone++) {
    const angle = -Math.PI / 2 + 2 * Math.PI * stone / n;
    const tick = visitTick.get(stone);
    const marker = document.createElement('div');
    marker.className = `example-stone${stone === 0 ? ' drain' : ''}${stone === 3 ? ' home' : ''}${tick ? ' visited' : ' skipped'}`;
    marker.style.left = `${50 + 40 * Math.cos(angle)}%`;
    marker.style.top = `${50 + 40 * Math.sin(angle)}%`;
    marker.innerHTML = `<strong>${stone}</strong>${tick ? `<small>T${tick}</small>` : ''}${n === 9 && stone === 0 ? '<span class="example-wrap-label">9 wraps to 0</span>' : ''}`;
    marker.setAttribute('aria-hidden', 'true');
    ring.append(marker);
    stones.set(stone, marker);
  }

  return { ring, landings, stones };
}

const examples = [drawExample(7), drawExample(9)];
const playButton = document.getElementById('ring-play-button');
const playIcon = playButton.querySelector('.ring-play-icon');
const playLabel = playButton.querySelector('.ring-play-label');
const playbackStatus = document.getElementById('ring-playback-status');
const TICK_MS = 1000;
let tick = 0;
let playing = false;
let nextTickTimer = null;

function setButtonState() {
  playButton.setAttribute('aria-pressed', String(playing));
  playIcon.textContent = playing ? 'Ⅱ' : '▶';
  playLabel.textContent = playing ? 'Pause Journey' : 'Play Journey';
}

function resetJourney() {
  tick = 0;
  for (const example of examples) {
    example.ring.classList.add('ring-animating');
    for (const stone of example.stones.values()) stone.classList.remove('journey-lit', 'current-landing');
  }
}

function showNextTick() {
  nextTickTimer = null;
  if (!playing) return;
  if (tick === 7) resetJourney();
  tick++;
  for (const example of examples) {
    if (tick > example.landings.length) continue;
    const landing = example.landings[tick - 1];
    const stone = example.stones.get(landing);
    for (const marker of example.stones.values()) marker.classList.remove('current-landing');
    stone.classList.add('journey-lit', 'current-landing');
  }
  const seven = examples[0].landings[tick - 1];
  const nine = tick < 3 ? `at stone ${examples[1].landings[tick - 1]}`
    : tick === 3 ? 'at 9 ≡ 0, in the drain' : 'already in the drain';
  playbackStatus.textContent = tick === 7
    ? 'Tick 7: the 7-clock ghost reaches 0. The journey will repeat.'
    : `Tick ${tick}: 7-clock ghost at stone ${seven}; 9-clock ghost ${nine}.`;
  nextTickTimer = setTimeout(showNextTick, tick === 7 ? 1800 : TICK_MS);
}

playButton.addEventListener('click', () => {
  if (playing) {
    playing = false;
    clearTimeout(nextTickTimer);
    nextTickTimer = null;
    playbackStatus.textContent = `Paused at tick ${tick}.`;
  } else {
    playing = true;
    if (tick === 0) {
      resetJourney();
      showNextTick();
    } else {
      playbackStatus.textContent = `Continuing after tick ${tick}.`;
      nextTickTimer = setTimeout(showNextTick, tick === 7 ? 1800 : TICK_MS);
    }
  }
  setButtonState();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !playing) return;
  playing = false;
  clearTimeout(nextTickTimer);
  nextTickTimer = null;
  playbackStatus.textContent = `Paused at tick ${tick}.`;
  setButtonState();
});
