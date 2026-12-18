import { getSession } from '@/lib/session';
import { recordMetric } from '@/lib/metrics';
import { ApiError } from '@/lib/errors';
import env from '@/lib/env';
import { getUser, updateUser } from 'models/user';
import { isEmailAllowed } from '@/lib/email/utils';
import { updateAccountSchema, validateWithSchema } from '@/lib/zod';
import { methods, type Input } from '@/lib/route';

const handlePUT = async (req: Request, { body }: Input) => {
  const data = validateWithSchema(updateAccountSchema, body);

  const session = await getSession();

  if ('email' in data) {
    const allowEmailChange = env.confirmEmail === false;

    if (!allowEmailChange) {
      throw new ApiError(400, 'Email change is not allowed.');
    }

    if (!isEmailAllowed(data.email)) {
      throw new ApiError(400, 'Please use your work email.');
    }

    const user = await getUser({ email: data.email });

    if (user && user.id !== session?.user.id) {
      throw new ApiError(400, 'Email already in use.');
    }
  }

  await updateUser({
    where: { id: session?.user.id },
    data,
  });

  recordMetric('user.updated');

  return new Response(null, { status: 204 });
};

const handlers = methods('PUT', { PUT: handlePUT });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
