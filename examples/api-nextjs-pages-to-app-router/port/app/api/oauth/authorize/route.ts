import env from '@/lib/env';
import jackson from '@/lib/jackson';
import { NextResponse } from 'next/server';
import {
  anyMethod,
  errorAnswer,
  methodNotAllowed,
  type Input,
} from '@/lib/route';
import { redirectAnswer } from '../../_lib/pages-compat';

const handleAuthorize = async (req: Request, { query, body }: Input) => {
  const { oauthController } = await jackson();

  const requestParams = req.method === 'GET' ? query : body;

  const { redirect_url, authorize_form } =
    await oauthController.authorize(requestParams);

  if (redirect_url) {
    return redirectAnswer(302, redirect_url);
  } else {
    return new Response(authorize_form ?? null, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
};

// The original's try/switch/catch.
const dispatch = async (req: Request, input: Input) => {
  try {
    switch (req.method) {
      case 'GET':
      case 'POST':
        return await handleAuthorize(req, input);
      default:
        return methodNotAllowed('GET, POST', req.method);
    }
  } catch (err: any) {
    return errorAnswer(err);
  }
};

const handlers = anyMethod(async (req: Request, input: Input) => {
  if (!env.teamFeatures.sso) {
    // The original sent this 404 without returning: the rest of the handler still ran (Jackson calls included),
    // but its answer could no longer be sent.
    try {
      await dispatch(req, input);
    } catch {
      // ignored, as the original's second answer was
    }

    return NextResponse.json(
      { error: { message: 'Not Found' } },
      { status: 404 }
    );
  }

  return await dispatch(req, input);
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
