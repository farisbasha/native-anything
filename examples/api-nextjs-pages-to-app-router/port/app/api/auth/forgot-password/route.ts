import { generateToken, validateEmail } from '@/lib/server-common';
import { sendPasswordResetEmail } from '@/lib/email/sendPasswordResetEmail';
import { ApiError } from '@/lib/errors';
import { recordMetric } from '@/lib/metrics';
import { validateRecaptcha } from '@/lib/recaptcha';
import { getUser } from 'models/user';
import { createPasswordReset } from 'models/passwordReset';
import { forgotPasswordSchema, validateWithSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handlePOST = async (req: Request, { body }: Input) => {
  const { email, recaptchaToken } = validateWithSchema(
    forgotPasswordSchema,
    body
  );

  await validateRecaptcha(recaptchaToken);

  if (!email || !validateEmail(email)) {
    throw new ApiError(422, 'The e-mail address you entered is invalid');
  }

  const user = await getUser({ email });

  if (!user) {
    throw new ApiError(422, `We can't find a user with that e-mail address`);
  }

  const resetToken = generateToken();

  await createPasswordReset({
    data: {
      email,
      token: resetToken,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // Expires in 1 hour
    },
  });

  await sendPasswordResetEmail(user, encodeURIComponent(resetToken));

  recordMetric('user.password.request');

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
