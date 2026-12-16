/**
 * Test-only shim, enabled by EXPO_PUBLIC_RWA_NOW at bundle time. It mirrors rewrite-anything's web driver
 * (frozen Date), so dates drawn by `new Date()` agree on both sides. Shipped builds leave it unset.
 * This app draws no random numbers, so only the clock is frozen.
 */
export function installDeterminism(): boolean {
  const now = process.env.EXPO_PUBLIC_RWA_NOW;
  if (!now) return false;
  const base = new Date(now).getTime();
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...a: unknown[]) {
      if (a.length === 0) super(base);
      // @ts-expect-error spread into the Date constructor
      else super(...a);
    }
    static now() {
      return base;
    }
  }
  // @ts-expect-error replace the global
  globalThis.Date = FixedDate;
  return true;
}
