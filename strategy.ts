// Two Chances: the trading rule, with no I/O. main.ts feeds it one closed bar at a time and
// turns the move it answers into an order.
//
// The rule takes at most two full-size positions in a window, one after the other:
//   1. the early pullback: the first small dip under the high of the window so far;
//   2. the flush: once the first position is closed, one deep dip that has started to bounce.
// Each position is bought and sold in equal slices, one order a bar, so no single fill moves
// the pool much.

/** One leg of the rule. Shares are fractions (0.01 is 1%); 0 switches a rule off. */
export interface Leg {
  look: number;      // bars of closes the high is taken over, the current bar included
  dip: number;       // arm when the close is this far under that high
  bounce: number;    // once armed, buy when the close is this far over the lowest close since
  target: number;    // sell at this gain over the average cost
  stop: number;      // sell at this loss under the average cost
  trailFrom: number; // the trail wakes once the peak close stood this far over the cost
  trail: number;     // then sell when the close is this far under the peak
}

/** The wide set of legs, and the reading of the opening bars that switches the rule to it. */
export interface Wild {
  early: Leg;
  flush: Leg;
  fromBar: number;   // first bar the reading is trusted on
  toBar: number;     // last bar the switch can happen on; after it the choice is final
  level: number;     // switch when the mean absolute 1-bar move so far (log return) reaches this
}

export interface Rules {
  early: Leg;
  flush: Leg;
  wild?: Wild;       // optional: legs for a wild tape (see Wild)
  slices: number;    // orders an entry or an exit is cut into
  endBars: number;   // sell what is left over this many last bars
  totalBars: number; // bars in the window
}

/** What the rule asks for on a bar: nothing, or one slice (1 / parts of the cash or of the position). */
export type Move = { kind: 'wait' } | { kind: 'buy'; parts: number } | { kind: 'sell'; parts: number };

/** What the rule is told on a bar. */
export interface Seen {
  seq: number;      // the bar's index in the window, from 0
  price: number;    // its close
  holding: boolean; // a position is open
  cost: number;     // the position's average cost per unit, fees included (unused when flat)
}

const WAIT: Move = { kind: 'wait' };

export class TwoChances {
  private readonly rules: Rules;
  private readonly closes: number[] = [];
  private leg: 1 | 2 = 1;
  private entered = 0;         // entries the current leg has made (each leg gets one)
  private buysLeft = 0;        // slices of the running entry still to send
  private sellsLeft = 0;       // slices of the running exit still to send
  private armed = false;       // the dip has been seen
  private armLow = Infinity;   // lowest close since it was
  private peak = 0;            // highest close since the entry
  private moved = 0;           // sum of the absolute 1-bar log returns so far
  private wildOn = false;      // the opening read as wild: the wide legs are in force

  constructor(rules: Rules) {
    this.rules = rules;
  }

  /** Highest of the last `look` closes, the current one included. */
  private high(look: number): number {
    let top = 0;
    for (let i = Math.max(0, this.closes.length - look); i < this.closes.length; i++) {
      if (this.closes[i] > top) top = this.closes[i];
    }
    return top;
  }

  decide(seen: Seen): Move {
    const { rules } = this;
    const { price } = seen;
    const n = this.closes.length;
    if (n > 0) this.moved += Math.abs(Math.log(price / this.closes[n - 1]));
    this.closes.push(price);
    const wild = rules.wild;
    if (wild && !this.wildOn && n >= wild.fromBar && n <= wild.toBar && this.moved / n >= wild.level) this.wildOn = true;
    const early = this.wildOn && wild ? wild.early : rules.early;
    const flush = this.wildOn && wild ? wild.flush : rules.flush;
    const left = rules.totalBars - 1 - seen.seq; // batches still to come after this one
    if (left <= 0) return WAIT;                  // an order sent on the last batch is refused

    if (seen.holding || this.buysLeft > 0) {
      if (price > this.peak) this.peak = price;
    }

    // A running exit goes on to its last slice whatever the price does.
    if (this.sellsLeft > 0) {
      const parts = this.sellsLeft;
      this.sellsLeft--;
      return { kind: 'sell', parts };
    }

    // A running entry sends its next slice, unless an exit below cuts it short.
    let move: Move = WAIT;
    if (this.buysLeft > 0) {
      move = { kind: 'buy', parts: this.buysLeft };
      this.buysLeft--;
    }

    if (seen.holding) {
      const leg = this.leg === 1 ? early : flush;
      const gain = price / seen.cost - 1;
      let out = left <= rules.endBars;
      if (leg.target > 0 && gain >= leg.target) out = true;
      if (leg.stop > 0 && gain <= -leg.stop) out = true;
      if (leg.trail > 0 && (leg.trailFrom === 0 || this.peak / seen.cost - 1 >= leg.trailFrom) && price <= this.peak * (1 - leg.trail)) out = true;
      if (!out) return move;
      this.buysLeft = 0;
      const parts = Math.max(1, Math.min(rules.slices, left));
      this.sellsLeft = parts - 1;
      this.armed = false;
      this.armLow = Infinity;
      return { kind: 'sell', parts };
    }
    if (move.kind === 'buy') return move;

    // Flat: the second leg takes over once the first has had its entry.
    if (this.leg === 1 && this.entered >= 1) {
      this.leg = 2;
      this.entered = 0;
      this.armed = false;
      this.armLow = Infinity;
    }
    if (this.entered >= 1) return WAIT;
    if (left <= rules.endBars + rules.slices) return WAIT; // too late to get in and out in slices

    const leg = this.leg === 1 ? early : flush;
    const top = this.high(leg.look);
    if (!this.armed && price <= top * (1 - leg.dip)) {
      this.armed = true;
      this.armLow = price;
    }
    if (!this.armed) return WAIT;
    if (price < this.armLow) this.armLow = price;
    if (leg.bounce > 0 && price < this.armLow * (1 + leg.bounce)) return WAIT;

    this.entered++;
    this.peak = price;
    this.buysLeft = rules.slices - 1;
    this.armed = false;
    this.armLow = Infinity;
    return { kind: 'buy', parts: rules.slices };
  }
}
