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

const RULES: Rules = {
  early: { look: 360, dip: 0.002, bounce: 0, target: 0.0125, stop: 0.02, trailFrom: 0.008, trail: 0.01 },
  flush: { look: 240, dip: 0.02, bounce: 0.003, target: 0.008, stop: 0.02, trailFrom: 0, trail: 0 },
  slices: 10,
  endBars: 8,
  totalBars: 1440,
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
