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
often it finishes near the top, not for its average day.

The numbers come from a lab outside this repository: candidates were replayed on about 3,200
past 24-hour windows of Binance 1-minute BTC (many start hours of 398 days) beside mock fields
of rival bots, then checked on other start hours with fresh fields and on the real tapes of
earlier races. Near the chosen values the score is flat, so the exact numbers are not tuned
to a peak.

That is a model, not a promise: it rests on mock rivals standing in for people who have not
entered yet. The rule's average day loses about 2 USDC, and a day that falls from the start
can cost it two stops, about 40 USDC. It is built to place high, not to be safe.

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
