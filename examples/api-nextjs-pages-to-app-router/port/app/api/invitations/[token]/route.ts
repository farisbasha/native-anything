import { getInvitation, isInvitationExpired } from 'models/invitation';
import { recordMetric } from '@/lib/metrics';
import { ApiError } from '@/lib/errors';
import { getInvitationSchema, validateWithSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

// Get the invitation by token
const handleGET = async (req: Request, { query }: Input) => {
  const { token } = validateWithSchema(
    getInvitationSchema,
    query as { token: string }
  );

  const invitation = await getInvitation({ token });

  if (await isInvitationExpired(invitation.expires)) {
    throw new ApiError(400, 'Invitation expired. Please request a new one.');
  }

  recordMetric('invitation.fetched');

  return NextResponse.json({ data: invitation }, { status: 200 });
};

// The original's catch: always 400, with the error's message only.
const handlers = methods('GET', { GET: handleGET }, (error: any) =>
  NextResponse.json(
    {
      error: { message: error.message },
    },
    { status: 400 }
  )
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
