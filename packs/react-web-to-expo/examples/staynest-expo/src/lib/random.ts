/**
 * The app's own random numbers (toast ids, booking and listing ids: `uid()` and `toast()` of the original).
 *
 * The web driver seeds Math.random once per page load and restarts it only on a document load (capture.ts), so in the original the
 * draws after sign-in are: the welcome toast's id (1), then the three seeded bookings (2, 3, 4), across a client-side navigation.
 * In the port the router draws random route keys from Math.random at every navigation, between those draws, and
 * `reseed()` at every navigation (determinism.02) would restart the sequence between them. So app code draws from a stream of
 * its own: the same mulberry32 generator with the same seed, started once when the app starts (the page-load equivalent),
 * untouched by library draws. Without EXPO_PUBLIC_RWA_SEED (a real build) it is Math.random.
 */
const seed = process.env.EXPO_PUBLIC_RWA_SEED;
let state = seed ? Number(seed) >>> 0 : 0;

export const appRandom: () => number = seed
  ? () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
  : () => Math.random();
