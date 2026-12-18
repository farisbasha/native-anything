import { permissions } from '@/lib/permissions';
import { throwIfNoTeamAccess } from 'models/team';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

// Get permissions for a team for the current user
const handleGET = async (req: Request, { query }: Input) => {
  const teamRole = await throwIfNoTeamAccess(query);

  return NextResponse.json(
    { data: permissions[teamRole.role] },
    { status: 200 }
  );
};

const handlers = methods('GET', { GET: handleGET });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
