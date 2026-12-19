// Fixes the server's clock for the proofs: `Date.now()` and `new Date()` return RWA_NOW (default 2 March 2026 12:00 UTC), the
// instant the flow's page clock starts from and the mock's times count back from. Loaded on both sides the same way
// (NODE_OPTIONS=--require /rig/clock.cjs); timers are untouched (they use the monotonic clock). Without it the server would write
// "N minutes ago" from the real date while the browser computes it from the frozen one.
'use strict';
const T = Date.parse(process.env.RWA_NOW || '2026-03-02T12:00:00Z');
const Real = Date;
class FixedDate extends Real {
  constructor(...args) {
    if (args.length === 0) super(T);
    else super(...args);
  }
  static now() {
    return T;
  }
}
global.Date = FixedDate;
