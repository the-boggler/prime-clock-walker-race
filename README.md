# Prime Clock: Walker Paths and Proof Ticks

A standalone static experiment in modular arithmetic. Every nonzero stone gets a walker whose stride equals its home number. Its dim ghost begins at that home stone. Tick 1 records its home stone as the first landing, and later ticks move it by its stride. Landing on zero drains it.

## Run locally

```sh
python3 -m http.server 8765 --directory dist
```

Open `http://localhost:8765`. The site has no build step.

The **Proof Ticks** mode is at `http://localhost:8765/proof-ticks.html`. It computes the exact clock proof threshold `⌊√N⌋` with `BigInt` for inputs of up to 300 digits. A bounded worker tries small factors, a deterministic 64-bit Miller–Rabin screen or 32 randomized rounds for larger numbers, and a bounded Pollard rho factor search after a composite witness. Results distinguish an exact first drain, a known drain that may not be first, proven primality, proven compositeness without a factor, probable primality, and timeout. The clock pace changes only the displayed duration. The 2 or 10 second compute budget ends difficult searches without claiming a verdict.

## Test

```sh
npm test
```

The full animation supports `2 ≤ N ≤ 100`. Larger exact integers open a single-stride inspection view. Arithmetic there uses `BigInt`, with return tick `N ÷ gcd(N, stride)` and at most 24 stepped landings. One inspected stride is not used as a primality verdict.

The vertical ladder is the default view. The walkers panel contains a horizontal, swipeable history for every walker, with page buttons and a direct picker.

The comparison puts prime 97 beside larger composite 143 with synchronized, scrollable ladders, drain boards, and an early-return evidence tile. The first drain ticks are 97 and 11 respectively. At tick 11, the composite ladder freezes on its proof while the prime ladder continues to tick 97. The comparison ladder permits up to 150 stones; the customizable ring stays limited to 100. The drain percentage is the share of walkers that have landed on zero, not a probability of primality.

Playback defaults to one second per tick and offers 1 ms instant result, 10 ms, 100 ms, and two through five seconds. This changes only the timer; the landing sequence and all tick-based results stay the same. The 1 ms setting renders only the complete result while recording every landing. At 10 ms, the display may skip visual frames while recording every landing.
