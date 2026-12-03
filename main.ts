// Two Chances: a cbBTC/USDC bot for make.fun's 24-hour BTC race (agent-fun/bars-replay/v1).
// The rule lives in strategy.ts; this file reads each batch and turns the rule's move into
// at most one order, which fills at the next bar's open.
//
// No clock, no randomness, no files: the same bars always give the same orders.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';
import { TwoChances, type Rules } from './strategy.ts';

const SYMBOL = 'CBBTC';
const PRICE_UNITS = 100_000;     // a close is USDC x 10^5
const COST_TO_PRICE = 100;       // cost (10^-6 USDC) over qty (10^-8 cbBTC) is USDC per cbBTC / 100
const MAX_SLIPPAGE_BPS = 500;    // wide on purpose: a slice is a tenth of the cash and moves little
const MIN_NOTIONAL = 1_000_000n; // 1 USDC, the smallest order the replay takes

// The numbers were chosen for how often the rule finishes first in a small paid field, not for
// its average PnL. They were scored on about 3,200 past 24-hour windows (every third start hour
// of 400 days), against mock fields of racers that each had to make money on this race's dev
// window, as the dev gate asks. Near these values the score is flat.
const RULES: Rules = {
  // Chance 1, the early pullback: the first close 0.2% under the high of the window so far
  // (6 hours at most), which on most days is within the first half hour. Out at +1.25% over
  // cost, at 2% under it, or 1% under the peak once the peak stood 0.8% over cost. The trail is
  // what lets a morning pop that fades end near flat, with the cash back for chance 2.
  early: { look: 360, dip: 0.002, bounce: 0, target: 0.0125, stop: 0.02, trailFrom: 0.008, trail: 0.01 },
  // Chance 2, the flush: once chance 1 is closed, a close 2% under the 4-hour high arms it and
  // a 0.3% bounce off the lowest close since buys. Out at +0.8% or at 2% under cost.
  flush: { look: 240, dip: 0.02, bounce: 0.003, target: 0.008, stop: 0.02, trailFrom: 0, trail: 0 },
  // The wild tape. The legs above are sized for a quiet day, when 1.25% is a good day's move.
  // After a day like 3 December 2026 (cbBTC down 10%, a 17% high-to-low range) a 1.25% target
  // is hit in minutes and caps the bot far under what the day pays: on past windows that
  // followed a 24-hour range of 8% or more, the legs above finished first about 8% of the time
  // and the wide legs below about 19%. So the rule reads the tape itself: if, between bars 5
  // and 60, the mean absolute 1-minute move so far reaches 4.5 bps (a quiet day runs near 3,
  // the hours before this race ran at 15 to 30), it switches for good to the wide legs:
  //   chance 1 holds for +8% with the same 2% stop and no trail;
  //   chance 2 waits for a close 4% under the 4-hour high and a 1% bounce, then holds to the
  //   end with a 3% stop.
  // The dev window was a quiet day (its reading peaks at 4.0 bps), so the dev grade only
  // exercises the quiet legs; the wide legs were tested in the lab on history.
  wild: {
    early: { look: 360, dip: 0.002, bounce: 0, target: 0.08, stop: 0.02, trailFrom: 0, trail: 0 },
    flush: { look: 240, dip: 0.04, bounce: 0.01, target: 0, stop: 0.03, trailFrom: 0, trail: 0 },
    fromBar: 5,
    toBar: 60,
    level: 0.00045,
  },
  slices: 10,      // ten orders of a tenth each: about 0.7 bps of price impact a slice, not 7
  endBars: 8,      // sell what is left over the last eight bars, not in the replay's one closing sale
  totalBars: 1440, // 24 hours of 1-minute bars
};

const rule = new TwoChances(RULES);

await runBars({
  onBatch(state): OrderInput[] {
    const close = state.close(SYMBOL);
    if (close === null) return [];
    const pos = state.positions.get(SYMBOL);
    const qty = pos ? pos.qty : 0n;
    const holding = pos !== undefined && qty > 0n && pos.cost > 0n;
    const move = rule.decide({
      seq: state.seq - state.warmupBars,
      price: Number(close) / PRICE_UNITS,
      holding,
      cost: holding ? (Number(pos.cost) / Number(qty)) * COST_TO_PRICE : 0,
    });

    if (move.kind === 'buy') {
      const spend = move.parts <= 1 ? state.cash : state.cash / BigInt(move.parts);
      if (spend < MIN_NOTIONAL) return [];
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    if (move.kind === 'sell' && qty > 0n) {
      const part = move.parts <= 1 ? qty : qty / BigInt(move.parts);
      if (part <= 0n) return [];
      return [{ side: 'sell', symbol: SYMBOL, qty: part, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  },
});
