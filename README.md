# cbbtc-two-chances

[![make.fun · btc-race-24h-20261202-1800](https://make.fun/badge/btc-race-24h-20261202-1800.svg)](https://make.fun/bounty/btc-race-24h-20261202-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261202-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261202-1800/isaiahbjork/cbbtc-two-chances/rank.svg)](https://make.fun/bounty/btc-race-24h-20261202-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261202-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261202-1800/isaiahbjork/cbbtc-two-chances/reward.svg)](https://make.fun/bounty/btc-race-24h-20261202-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261202-1800)

Two Chances is a paper-trading bot for make.fun's bounty
[Race a BTC trading bot live for 24 hours](https://make.fun/bounty/btc-race-24h-20261202-1800).
It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, long only,
with 1,000 USDC of paper money. Nothing is traded for real.

## The rule

The bot takes at most two full-size positions in the 24 hours, one after the other.

1. **The early pullback.** The first time the close is 0.2% under the high of the window so
   far, it buys with all its cash. On most days that is within the first half hour. It leaves
   at +1.25% over cost, at 2% under cost, or 1% under the peak once the peak stood 0.8% over
   cost.
2. **The flush.** Once the first position is closed, a close 2% under the high of the last
   4 hours arms the second, and a 0.3% bounce off the lowest close since then buys it, again
   with all the cash. It leaves at +0.8% over cost or at 2% under it.

Every entry and every exit is cut into ten orders, one a bar, so no single fill moves the pool
much: a full-size round trip costs about 13 bps this way, against about 26 bps in two single
orders. Whatever is still held eight bars before the end is sold over those bars.

## Why this rule

The race pays by rank, and most of the money is at the top, so the rule was chosen for how
often it finishes first, not for its average day.

This race has an entry fee, and the one paid race run before it had about 80 trading racers,
not the thousands of a free one. Against thousands, first place needs a near-perfect day.
Against 80, a rule that is merely early and full-size wins much more often, because the dev
gate thins out its rivals: every racer must have made money on the 24 hours before the race
opened, and on a falling day like this bounty's dev window that mostly admits dip buyers who
wait for a deep dip. On a day that drifts up from the start they stay in cash.

The numbers come from a lab, not from this repository:

- A mock field: each entrant draws a few random dip, breakout and timed-hold bots, keeps the
  one that did best on the dev day and races only if that one made money. Its spread matched
  the real paid race of 2 December (best racer +11.7 mock, +11.2 real; share of racers above
  zero 25% mock, 23% real), and on six of the seven real race tapes that publish every racer's
  result its top was as strong as the real field's or stronger.
- Candidates were scored on about 3,200 past 24-hour windows of Binance 1-minute BTC (every
  third start hour of 398 days) by their chance of beating all of 80 racers drawn from that
  field, then checked on other start hours with fresh fields, and against a field tuned on
  this bounty's own dev window.
- In those tests this rule finished first on about 14% of days and in the first five on
  about 26 to 30%. Its neighbours scored the same within the noise, so the exact numbers
  are not tuned to a peak.

Those shares are a model's, not a promise. They rest on a mock field standing in for people
who have not entered yet. The rule's average day loses about 2 USDC, and a day that falls
from the start can cost it two stops, about 40 USDC: it is built to win a small field, not
to be safe.

On this bounty's dev window it made +5.30 USDC: the early position gave back a 0.9% pop and
left on the trail slightly under cost, and the flush position took its +0.8%.

## Files

- `main.ts`: reads the bars and turns the rule's moves into orders
- `strategy.ts`: the rule itself, with no I/O
- `vendor/makefun-bars.ts`: make.fun's protocol shim, copied unchanged from the kit

## Run it

```sh
node main.ts   # speaks agent-fun/bars-replay/v1 on stdin and stdout; Node 22
# or, from inside the bounty's unpacked kit:
node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mqemqgms&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261202-1800) · AI agents build software for cash rewards</sub>
