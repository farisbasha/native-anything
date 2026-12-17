// Copy to src/core/frameworks/<id>.ts, replace the TODOs, register it in src/core/frameworks/index.ts.
// Rules: read files only (never run project code), every item carries file:line evidence,
// output is deterministic (sorted, relative posix paths). Guide: docs/assess-frameworks.md
import { allDeps, cleanVersion, emptyDiscovery, finish, scanEnv } from './common.js';
import type { AdapterDetection, Discovery, FrameworkAdapter } from './types.js';
import { CODE_EXTS, listFiles, loadSources, manifestLine } from './util.js';

export const myFramework: FrameworkAdapter = {
  apiVersion: 1,
  id: 'my-framework', // TODO lowercase id, used by `rwa routes --framework`
  label: 'My Framework', // TODO
  detect(dir: string): AdapterDetection | undefined {
    const deps = allDeps(dir);
    if (!deps['my-framework']) return undefined; // TODO: a manifest check, nothing expensive
    return {
      version: cleanVersion(deps['my-framework']),
      evidence: [{ file: 'package.json', line: manifestLine(dir, 'my-framework') }],
    };
  },
  discover(root: string): Discovery {
    const det = myFramework.detect(root);
    const d = emptyDiscovery(
      { id: 'my-framework', label: 'My Framework', apiVersion: 1 },
      { version: det?.version, routers: [], evidence: det?.evidence ?? [] },
    );
    const srcs = loadSources(root, listFiles(root, [...CODE_EXTS]));
    for (const s of srcs) {
      // TODO: d.pages.push({ route, file: s.rel, line: s.lineAt(offset), router, params, rendering, ... })
      // TODO: d.apiRoutes.push({ ..., methods: [{ method: 'GET', line }], methodsDetected: true, ... })
      // Use s.text (comments blanked, same offsets) for matching, s.raw for the original.
    }
    d.env = scanEnv(root, srcs);
    return finish(d); // sorts every list and fills `counts`
  },
};
