import { pickStack } from '../detect/pick.js';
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

/** Detector framework id (`rwa detect`) -> the route reader for it. */
export const ROUTE_READERS: Readonly<Record<string, string>> = { nextjs: 'nextjs', 'react-web': 'react-web' };

/**
 * The route reader for the stack the detector registry finds in the folder itself (one detection brain: a Nuxt app
 * is never read as Vue or React). `id` forces an adapter.
 */
export function pickAdapter(dir: string, id?: string): FrameworkAdapter | undefined {
  if (id) return findAdapter(id);
  const { stack } = pickStack(dir, (s) => s.dir === '.' && !!ROUTE_READERS[s.frameworkId]);
  return stack ? findAdapter(ROUTE_READERS[stack.frameworkId]) : undefined;
}

export function discoverRoutes(dir: string, id?: string): Discovery | undefined {
  return pickAdapter(dir, id)?.discover(dir);
}
