import { exactReturnTick, landingAt } from './logic.js';

function drawExample(n) {
  const ring = document.getElementById(`ring-example-${n}`);
  const drainTick = Number(exactReturnTick(BigInt(n), 3n));
  const landings = Array.from({ length: drainTick }, (_, index) =>
    Number(landingAt(BigInt(n), 3n, BigInt(index + 1))));
  const visitTick = new Map(landings.map((stone, index) => [stone, index + 1]));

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
  }
}

drawExample(7);
drawExample(9);
