import jackson from '@/lib/jackson';
import { methods, type Input } from '@/lib/route';
import { jsonAnswer } from '../../_lib/pages-compat';

const handlePOST = async (req: Request, { body }: Input) => {
  const { oauthController } = await jackson();

  const token = await oauthController.token(body);

  return jsonAnswer(token, 200);
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
