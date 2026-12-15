import { nextjs } from './nextjs.js';
import { reactWeb } from './react-web.js';
import type { Discovery, FrameworkAdapter } from './types.js';

export { discoveryToOpenApi, discoveryToRequests, renderDiscovery } from './export.js';
export type * from './types.js';
export { FRAMEWORK_ADAPTER_API } from './types.js';

/**
 * Registered adapters, most specific first. To add one: write `<id>.ts` exporting a
 * `FrameworkAdapter`, add it here, add a fixture in test/fixtures/frameworks and one line in
 * test/frameworks.test.ts. See docs/assess-frameworks.md.
 */
export const ADAPTERS: readonly FrameworkAdapter[] = [nextjs, reactWeb];

export function findAdapter(id: string): FrameworkAdapter | undefined {
  return ADAPTERS.find((a) => a.id === id);
}

/** The first adapter whose `detect` matches the folder. */
export function pickAdapter(dir: string, id?: string): FrameworkAdapter | undefined {
  if (id) return findAdapter(id);
  return ADAPTERS.find((a) => a.detect(dir));
}

export function discoverRoutes(dir: string, id?: string): Discovery | undefined {
  return pickAdapter(dir, id)?.discover(dir);
}
