import jackson from '@/lib/jackson';
import { methods, type Input } from '@/lib/route';
import { redirectAnswer } from '../../_lib/pages-compat';

const handlePOST = async (req: Request, { body }: Input) => {
  const { oauthController } = await jackson();

  const { RelayState, SAMLResponse } = body;

  const { redirect_url } = await oauthController.samlResponse({
    RelayState,
    SAMLResponse,
  });

  if (!redirect_url) {
    throw new Error('No redirect URL found.');
  }

  return redirectAnswer(302, redirect_url);
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
