import { sendAudit } from '@/lib/retraced';
import {
  deleteTeam,
  getCurrentUserWithTeam,
  getTeam,
  throwIfNoTeamAccess,
  updateTeam,
} from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { recordMetric } from '@/lib/metrics';
import { ApiError } from '@/lib/errors';
import env from '@/lib/env';
import { updateTeamSchema, validateWithSchema } from '@/lib/zod';
import { Prisma, Team } from '@prisma/client';
import { NextResponse } from 'next/server';
import { anyMethod, methodNotAllowed, type Input } from '@/lib/route';

// Get a team by slug
const handleGET = async (req: Request, { query }: Input) => {
  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team', 'read');

  const team = await getTeam({ id: user.team.id });

  recordMetric('team.fetched');

  return NextResponse.json({ data: team }, { status: 200 });
};

// Update a team
const handlePUT = async (req: Request, { query, body }: Input) => {
  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team', 'update');

  const { name, slug, domain } = validateWithSchema(updateTeamSchema, body);

  let updatedTeam: Team | null = null;

  try {
    updatedTeam = await updateTeam(user.team.slug, {
      name,
      slug,
      domain,
    });
  } catch (error: any) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002' &&
      error.meta?.target
    ) {
      const target = error.meta.target as string[];

      if (target.includes('slug')) {
        throw new ApiError(409, 'This slug is already taken for a team.');
      }

      if (target.includes('domain')) {
        throw new ApiError(
          409,
          'This domain is already associated with a team.'
        );
      }
    }

    throw error;
  }

  sendAudit({
    action: 'team.update',
    crud: 'u',
    user,
    team: user.team,
  });

  recordMetric('team.updated');

  return NextResponse.json({ data: updatedTeam }, { status: 200 });
};

// Delete a team
const handleDELETE = async (req: Request, { query }: Input) => {
  if (!env.teamFeatures.deleteTeam) {
    throw new ApiError(404, 'Not Found');
  }

  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team', 'delete');

  await deleteTeam({ id: user.team.id });

  sendAudit({
    action: 'team.delete',
    crud: 'd',
    user,
    team: user.team,
  });

  recordMetric('team.removed');

  return new Response(null, { status: 204 });
};

// The team access check ran before the method switch, so every method goes through it.
const handlers = anyMethod(async (req: Request, input: Input) => {
  await throwIfNoTeamAccess(input.query);

  switch (req.method) {
    case 'GET':
      return await handleGET(req, input);
    case 'PUT':
      return await handlePUT(req, input);
    case 'DELETE':
      return await handleDELETE(req, input);
    default:
      return methodNotAllowed('GET, PUT, DELETE', req.method);
  }
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
