import { NextResponse } from 'next/server';
import { anyMethod } from '@/lib/route';

const handlers = anyMethod(async () =>
  NextResponse.json({ message: 'Hello World!' }, { status: 200 })
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
