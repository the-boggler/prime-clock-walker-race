# Prime Clock: Walker Paths

Created by [William Reed Buckley Mower](https://buildwithbuckley.com/).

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

The comparison starts with prime 97 beside composite 143 and lets visitors pick another prime and composite pair. Available pairs ensure the composite's first drain comes before the prime's. Synchronized, scrollable ladders show drain boards and early-return evidence. The first drain ticks for the starting pair are 97 and 11 respectively. At tick 11, the composite ladder freezes on its proof while the prime ladder continues to tick 97. The comparison ladder permits up to 150 stones. Visitors can follow strides 2 through N − 1 on the prime clock, and 1 through N − 1 on the composite clock. The drain percentage is the share of walkers that have landed on zero, not a probability of primality.

The page ends with a "More fun with primes" card linking to [Buck’s Horn](https://the-boggler.github.io/bucks-horn/).

Immediately after the introduction, two small ring diagrams follow walker 3. At rest, the visited route is yellow: all seven stones on 7, and only 3, 6, and the drain at 0 on 9 (where a landing at 9 wraps). A large Play Journey button beneath the rings runs both journeys on shared one-second ticks, lighting each visited stone green as walker 3 lands, then looping after the 7-clock ghost drains. The diagrams label each landing tick and explain why a hop drains only when it lands on zero.

Playback defaults to one second per tick and offers 1 ms instant result, 10 ms, 100 ms, and two through five seconds. This changes only the timer; the landing sequence and all tick-based results stay the same. The 1 ms setting renders only the complete result while recording every landing. At 10 ms, the display may skip visual frames while recording every landing.

## Miller–Rabin Clock Logic

The [multiplication clock](https://the-boggler.github.io/prime-clock-walker-race/miller-rabin.html) includes step-by-step learner presets and a worker-backed lab for decimal inputs up to 2,048 digits. The lab distinguishes exact primality, probable primality, and passes for hand-picked bases. Large rings plot exact residues at approximate angles rather than allocating a mark for every integer.
