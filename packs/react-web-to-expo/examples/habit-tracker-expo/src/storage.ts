import seed from './seed.json';

/**
 * The web original keeps its data in `localStorage`; the copied service code (src/services) still calls it, so the port installs an
 * in-memory `localStorage`. Every launch starts from `seed.json` (the demo data the web draws under the capture determinism, dumped
 * by gate/dump-seed.mjs), like a fresh Chrome profile. Data is not persisted between launches in this example.
 */
const data = new Map<string, string>([
  ['habit-tracker-habits', JSON.stringify(seed.habits)],
  ['habit-tracker-logs', JSON.stringify(seed.logs)],
]);

const storage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, String(v)),
  removeItem: (k: string) => void data.delete(k),
  clear: () => data.clear(),
};

(globalThis as unknown as { localStorage: typeof storage }).localStorage = storage;
