/**
 * Test-only shim, enabled by EXPO_PUBLIC_RWA_SEED / EXPO_PUBLIC_RWA_NOW at bundle time.
 * It mirrors rewrite-anything's web driver (frozen Date, seeded mulberry32 Math.random), so the
 * web original and this port draw the same "random" questions. Shipped builds leave both unset.
 */
let seedValue: number | null = null;
let state = 0;

/**
 * The web driver seeds Math.random once per page load, and the app draws its first random numbers
 * on the first tap. React Native and Expo draw some numbers of their own at startup, so test builds
 * restart the sequence at every navigation: the first draw after a tap is then the same on both.
 */
export function reseed(): void {
  if (seedValue !== null) state = seedValue;
}

export function installDeterminism(): boolean {
  const seed = process.env.EXPO_PUBLIC_RWA_SEED;
  const now = process.env.EXPO_PUBLIC_RWA_NOW;
  if (!seed && !now) return false;
  if (now) {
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
  }
  if (seed) {
    seedValue = Number(seed) >>> 0;
    state = seedValue;
    Math.random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  return true;
}
