// The build of Actual's web client, ported from vite.config.mts (the pinned original) to Next.js. Each block names what it
// replaces. Built with webpack (`next build --webpack`): the worker constructors and loaders below are webpack's.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

// Vite's import.meta.env at build time (vite.config.mts: envPrefix REACT_APP_, base '/'); the worker hash comes from
// next/stage-engine.mjs, as REACT_APP_BACKEND_WORKER_HASH came from the kcab step
const viteEnv = {
  DEV: false,
  PROD: true,
  MODE: 'browser',
  BASE_URL: '/',
  SSR: false,
  REACT_APP_BACKEND_WORKER_HASH: process.env.REACT_APP_BACKEND_WORKER_HASH,
};
for (const [k, v] of Object.entries(process.env)) if (k.startsWith('REACT_APP_') && !(k in viteEnv)) viteEnv[k] = v;

// Actual's sync-server answers on the same address as the client (it serves both in a deployment). Its paths
// (packages/sync-server/src/app.ts) are passed to it; everything else is the client's.
// the proof runs the port at the original's address (web-proof.json), so its sync-server is on the same port + 100
const syncServer = process.env.RWA_SYNC_SERVER ?? 'http://127.0.0.1:18197';
const serverPaths = ['sync', 'account', 'api-keys', 'gocardless', 'simplefin', 'pluggyai', 'akahu', 'secret', 'cors-proxy', 'admin', 'openid'];

/** @type {import('next').NextConfig} */
export default {
  // `next start` from a folder that holds only what the server needs (the workspace's node_modules are large)
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  // @vitejs/plugin-react + babel with reactCompilerPreset
  reactCompiler: true,
  // workspace packages ship TypeScript sources (Vite compiled them as part of the app)
  transpilePackages: ['@actual-app/core', '@actual-app/components', '@actual-app/crdt'],
  // the original's build does not type-check either (tsc runs in a separate script)
  typescript: { ignoreBuildErrors: true },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  async rewrites() {
    return {
      beforeFiles: [
        ...serverPaths.map((p) => ({ source: `/${p}/:path*`, destination: `${syncServer}/${p}/:path*` })),
        // /enablebanking/auth_callback is a page of the client; the rest of /enablebanking is the server's
        { source: '/enablebanking/:path((?!auth_callback).*)', destination: `${syncServer}/enablebanking/:path` },
        ...['mode', 'info', 'health', 'metrics'].map((p) => ({ source: `/${p}`, destination: `${syncServer}/${p}` })),
      ],
    };
  },
  async headers() {
    // the sync-server sends these with every response (app.ts): SharedArrayBuffer for the database worker needs them
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        ],
      },
    ];
  },
  webpack(config, { webpack }) {
    const own = [path.resolve(here, 'src'), path.resolve(here, '../loot-core/src'), path.resolve(here, '../component-library/src')];
    config.module.rules.unshift(
      {
        test: /\.[cm]?[jt]sx?$/,
        include: own,
        enforce: 'pre',
        use: [{ loader: path.resolve(here, 'next/vite-features-loader.cjs'), options: { env: viteEnv } }],
      },
      { resourceQuery: /sharedworker/, use: [{ loader: path.resolve(here, 'next/sharedworker-loader.cjs') }] },
    );
    // every `from 'react-router'` of the client goes to the App Router adapter
    config.resolve.alias['react-router$'] = path.resolve(here, 'next/react-router.tsx');
    config.plugins.push(
      // vite-plugin-pwa: no service worker in the port
      new webpack.NormalModuleReplacementPlugin(/^virtual:pwa-register$/, path.resolve(here, 'next/pwa-register.ts')),
      // vite.config.mts injectShims(): `global` from src/build-shims.js
      new webpack.ProvidePlugin({ global: [path.resolve(here, 'src/build-shims.js'), 'global'] }),
    );
    return config;
  },
};
