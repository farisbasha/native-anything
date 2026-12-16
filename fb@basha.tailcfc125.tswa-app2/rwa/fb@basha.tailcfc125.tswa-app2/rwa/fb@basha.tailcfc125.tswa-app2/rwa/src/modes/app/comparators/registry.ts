import fs from 'node:fs';
import path from 'node:path';

import { a11yKit, loadA11yInputs } from '../a11y/kit.js';
import { flowKit, loadFlowInputs } from '../flows/kit.js';
import { loadWebPixelInputs, webPixelKit } from '../web-pixel-kit.js';
import type { ComparatorKit } from './kit.js';

/**
 * Every comparator that ships with the tool, and how to build its kit from a recorded fixture folder. To add one:
 * write the comparator and its kit (docs/contributing/comparator.md), then add one entry here. `rwa conformance`,
 * `rwa selftest` and the conformance test pick it up with no other change.
 */
export interface KitEntry {
  id: string;
  /** Builds the kit from a trust fixture folder (fixture.json + recorded/...); null when the fixture lacks what it needs. */
  build(fixtureDir: string): ComparatorKit<never> | null;
}

export const KITS: KitEntry[] = [
  {
    id: 'a11y',
    build(dir) {
      if (!fs.existsSync(path.join(dir, 'recorded'))) return null;
      const android = path.join(dir, 'a11y-android.xml');
      return a11yKit(
        loadA11yInputs({ trust: dir, androidDump: fs.existsSync(android) ? android : undefined }),
      ) as unknown as ComparatorKit<never>;
    },
  },
];

KITS.push({
  id: 'flow',
  build: (dir) =>
    fs.existsSync(path.join(dir, 'recorded'))
      ? (flowKit(loadFlowInputs(dir)) as unknown as ComparatorKit<never>)
      : null,
});

/** Recorded web captures: `<fixture>/web/` when the fixture has one, otherwise the shipped examples/web-trust. */
const WEB_TRUST = path.resolve(import.meta.dirname, '../../../../../examples/web-trust');
KITS.push({
  id: 'web-pixel',
  build(dir) {
    const own = path.join(dir, 'web');
    const from = fs.existsSync(own) ? own : WEB_TRUST;
    return fs.existsSync(from)
      ? (webPixelKit(loadWebPixelInputs(from)) as unknown as ComparatorKit<never>)
      : null;
  },
});

export const kitIds = () => KITS.map((k) => k.id);
