# Prime Clock: Walker Paths

A standalone static experiment in modular arithmetic. Every nonzero stone gets a walker whose stride equals its home number. Its dim ghost begins at that home stone. Tick 1 records its home stone as the first landing, and later ticks move it by its stride. Landing on zero drains it.

## Run locally

```sh
npm run dev
```

Open `http://localhost:8765` in your browser. Stop the server with Ctrl+C. The site has no build step or install step beyond Node.js.

## Publish

GitHub Actions runs the tests and publishes `dist/` to [the production site](https://the-boggler.github.io/prime-clock-walker-race/) on every push to `main`. You can also run the **Publish Prime Clock** workflow manually from the repository's Actions tab.

## Test

```sh
npm test
```

The full animation supports `2 ≤ N ≤ 100`. Larger exact integers open a single-stride inspection view. Arithmetic there uses `BigInt`, with return tick `N ÷ gcd(N, stride)` and at most 24 stepped landings. One inspected stride is not used as a primality verdict.

The vertical ladder is the default view. The walkers panel contains a horizontal, swipeable history for every walker, with page buttons and a direct picker.
Each ladder highlights only the watched walker's current rung and scrolls to follow it, including when that walker reaches the drain. Other ghosts remain visible but subdued.

The comparison starts with prime 97 beside composite 143 and lets visitors pick another prime and composite pair. Available pairs ensure the composite's first drain comes before the prime's. Synchronized, scrollable ladders show drain boards and early-return evidence. The first drain ticks for the starting pair are 97 and 11 respectively. At tick 11, the composite ladder freezes on its proof while the prime ladder continues to tick 97. The comparison ladder permits up to 150 stones; the customizable ring stays limited to 100. The drain percentage is the share of walkers that have landed on zero, not a probability of primality.

Beneath the limited prime/composite comparison, a separate two-number test accepts any two integers up to 300 digits. When both numbers have at most 150 stones, it builds two synchronized ladders and starts a race; each ladder stops at its own first drain. Larger choices show one selected ghost per clock in a seven-stone moving window. Playback samples 24 landings at a time, with an exact jump to each selected ghost’s drain. This path is an illustration; it need not show the clock’s earliest drain. The test also runs bounded background analysis for about two seconds per number and reports exact first drains where proven, probable primality where appropriate, or an inconclusive result. The page explains the prime-testing idea and why drawing or checking huge clocks without bounds could freeze a browser. The single-number clock remains available below for full small-clock animation or exact large-number stride inspection.

Immediately after the introduction, two small ring diagrams follow walker 3. On 7 it visits every nonzero stone before draining at tick 7; all seven visited stones are yellow. On 9 it visits only 3 and 6 before its third landing, 9, wraps to the yellow drain at 0; the other stones stay dim. A Play button runs both journeys on shared one-second ticks, lighting each stone on arrival, then looping after the 7-clock ghost drains. The diagrams label each landing tick and explain why a hop drains only when it lands on zero.

Playback defaults to one second per tick and offers 1 ms instant result, 10 ms, 100 ms, and two through five seconds. This changes only the timer; the landing sequence and all tick-based results stay the same. The 1 ms setting renders only the complete result while recording every landing. At 10 ms, the display may skip visual frames while recording every landing.
