import { serve } from '@hono/node-server';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
for (const name of ['NEXTAUTH_SECRET', 'POSTGRES_PRISMA_URL']) {
  if (!process.env[name]) throw new Error(`${name} is required (same variables as the Next.js app)`);
}
const server = serve({ fetch: createApp().fetch, port, hostname: '0.0.0.0' }, () => console.log(`listening on ${port}`));

// Honour the marker set in app.ts: the Node adapter writes the head itself, so patch writeHead per response.
server.prependListener('request', (_req, res) => {
  const writeHead = res.writeHead.bind(res) as (...a: unknown[]) => unknown;
  (res as { writeHead: unknown }).writeHead = (status: number, headers?: Record<string, unknown>) => {
    if (headers && typeof headers === 'object' && !Array.isArray(headers) && headers['x-rwa-no-content-type']) {
      const { 'content-type': _ct, 'x-rwa-no-content-type': _m, ...rest } = headers;
      return writeHead(status, rest);
    }
    return writeHead(status, headers);
  };
});
