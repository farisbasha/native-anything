import crypto from 'crypto';

import env from '@/lib/env';
import { ApiError } from '@/lib/errors';
import { handleEvents } from '@/lib/jackson/dsyncEvents';
import { anyMethod, type Input } from '@/lib/route';
import { endAnswer } from '../../_lib/pages-compat';

// No method switch in the original: every method reaches the handler, and every outcome (a wrong method included)
// ends the response with an empty 200.
const handlers = anyMethod(async (req: Request, { body }: Input) => {
  try {
    if (req.method != 'POST') {
      throw new ApiError(400, `Method ${req.method} Not Allowed`);
    }

    if (!verifyWebhookSignature(req, body)) {
      console.error('Signature verification failed.');
      return endAnswer();
    }

    await handleEvents(body);

    return endAnswer();
  } catch (error: any) {
    console.error(error);
    return endAnswer();
  }
});

// `body` is what `req.body` was in the original (the parsed body).
const verifyWebhookSignature = (req: Request, body: any) => {
  const signatureHeader = req.headers.get('boxyhq-signature') as string;

  if (!signatureHeader) {
    return false;
  }

  const [t, s] = signatureHeader.split(',');
  const timestamp = parseInt(t.split('=')[1]);
  const signature = s.split('=')[1];

  const expectedSignature = crypto
    .createHmac('sha256', env.jackson.dsync.webhook_secret as string)
    .update(`${timestamp}.${JSON.stringify(body)}`)
    .digest('hex');

  return signature === expectedSignature;
};

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
