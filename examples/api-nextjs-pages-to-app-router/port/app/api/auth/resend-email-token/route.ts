import { sendVerificationEmail } from '@/lib/email/sendVerificationEmail';
import { ApiError } from '@/lib/errors';
import { getUser } from 'models/user';
import { createVerificationToken } from 'models/verificationToken';
import { resendEmailToken, validateWithSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handlePOST = async (req: Request, { body }: Input) => {
  const { email } = validateWithSchema(resendEmailToken, body);

  const user = await getUser({ email });

  if (!user) {
    throw new ApiError(422, `We can't find a user with that e-mail address`);
  }

  const newVerificationToken = await createVerificationToken({
    identifier: email,
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // Expires in 24 hours),
  });

  await sendVerificationEmail({
    user,
    verificationToken: newVerificationToken,
  });
  return NextResponse.json({}, { status: 200 });
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
