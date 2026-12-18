// Leave the openid-client import to get nextjs to leave the library in node_modules after build
import * as dummy from 'openid-client';
import * as jose from 'jose';

import { NextResponse } from 'next/server';
import { anyMethod } from '@/lib/route';
import { uncaughtAnswer } from '../_lib/pages-compat';

const handlers = anyMethod(async () => {
  const unused = dummy; // eslint-disable-line @typescript-eslint/no-unused-vars
  const unused2 = jose; // eslint-disable-line @typescript-eslint/no-unused-vars
  return NextResponse.json({}, { status: 200 });
}, uncaughtAnswer);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
