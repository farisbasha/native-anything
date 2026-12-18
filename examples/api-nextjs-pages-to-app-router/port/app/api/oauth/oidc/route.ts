import jackson, { OIDCAuthzResponsePayload } from '@/lib/jackson';
import { anyMethod, type Input } from '@/lib/route';
import { redirectAnswer, stalledAnswer } from '../../_lib/pages-compat';

// No method switch in the original: a non-GET throws a plain object, which the catch answers as a 500
// (`err.status` is undefined) with the message "Method not allowed".
const handlers = anyMethod(async (req: Request, { query }: Input) => {
  if (req.method !== 'GET') {
    throw { message: 'Method not allowed', statusCode: 405 };
  }

  const { oauthController } = await jackson();

  const { redirect_url } = await oauthController.oidcAuthzResponse(
    query as unknown as OIDCAuthzResponsePayload
  );
  if (redirect_url) {
    return redirectAnswer(302, redirect_url);
  }

  // The original sent nothing when there was no redirect URL.
  return stalledAnswer(req);
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
