import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { anyMethod } from '@/lib/route';

import packageInfo from '../../../package.json';

const handlers = anyMethod(
  async (req) => {
    if (req.method !== 'GET') {
      throw new Error('Method not allowed');
    }

    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({ version: packageInfo.version }, { status: 200 });
  },
  (err: any) => {
    const { statusCode = 503 } = err;

    return NextResponse.json({}, { status: statusCode });
  }
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
