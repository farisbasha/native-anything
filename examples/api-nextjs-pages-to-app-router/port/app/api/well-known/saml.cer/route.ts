import jackson from '@/lib/jackson';
import env from '@/lib/env';
import { anyMethod } from '@/lib/route';
import { redirectAnswer, uncaughtAnswer } from '../../_lib/pages-compat';

// No method switch and no try/catch in the original: a non-GET throws a plain object (not a Next.js ApiError),
// which the API resolver answered with its plain-text 500, not a 405.
const handlers = anyMethod(async (req: Request) => {
  if (req.method !== 'GET') {
    throw { message: 'Method not allowed', statusCode: 405 };
  }

  const { spConfig } = await jackson();
  const config = await spConfig.get();

  if (env.jackson.selfHosted) {
    // `res.redirect(url)`: 307
    return redirectAnswer(307, `${env.jackson.externalUrl}/.well-known/saml.cer`);
  }

  return new Response(config.publicKey ?? null, {
    status: 200,
    headers: { 'Content-Type': 'application/x-x509-ca-cert' },
  });
}, uncaughtAnswer);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
