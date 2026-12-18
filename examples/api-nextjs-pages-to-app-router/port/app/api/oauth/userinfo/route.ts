import { ApiError } from '@/lib/errors';
import jackson from '@/lib/jackson';
import { methods, type Input } from '@/lib/route';
import { jsonAnswer } from '../../_lib/pages-compat';

const handleGET = async (req: Request, { query }: Input) => {
  const { oauthController } = await jackson();

  let token = req.headers.get('authorization')?.split(' ')[1];

  if (!token) {
    let arr: string[] = [];
    arr = arr.concat(query.access_token || '');

    if (arr[0].length > 0) {
      token = arr[0];
    }
  }

  if (!token) {
    throw new ApiError(401, 'Unauthorized');
  }

  const profile = await oauthController.userInfo(token);

  return jsonAnswer(profile, 200);
};

const handlers = methods('GET', { GET: handleGET });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
