import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
for (const name of ['NEXTAUTH_SECRET', 'POSTGRES_PRISMA_URL']) {
  if (!process.env[name]) throw new Error(`${name} is required (same variables as the Next.js app)`);
}
await createApp().listen({ port, host: '0.0.0.0' });
console.log(`listening on ${port}`);
