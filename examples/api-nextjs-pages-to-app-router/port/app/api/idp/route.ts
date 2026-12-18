import jackson from '@/lib/jackson';
import { NextResponse } from 'next/server';
import { anyMethod } from '@/lib/route';
import { uncaughtAnswer } from '../_lib/pages-compat';

// No method switch and no try/catch in the original: every method lists the providers, a throw is the API
// resolver's plain-text 500.
const handlers = anyMethod(async () => {
  const { directorySync } = await jackson();

  // List of directory sync providers
  return NextResponse.json(
    { data: directorySync.providers() },
    { status: 200 }
  );
}, uncaughtAnswer);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
