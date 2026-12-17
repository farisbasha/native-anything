// Money is a number of currency units. Every amount a client sees goes through cents() once, at the end of its sum.
export const cents = (x) => Math.round(x * 100) / 100;
export const fixed = (x) => x.toFixed(2);
