import { slugify } from '@/lib/server-common';
import { ApiError } from '@/lib/errors';
import { createTeam, getTeams, isTeamExists } from 'models/team';
import { NextResponse } from 'next/server';
import { recordMetric } from '@/lib/metrics';
import { createTeamSchema, validateWithSchema } from '@/lib/zod';
import { getCurrentUser } from 'models/user';
import { methods, type Input } from '@/lib/route';

// Get teams
const handleGET = async () => {
  const user = await getCurrentUser();
  const teams = await getTeams(user.id);

  recordMetric('team.fetched');

  return NextResponse.json({ data: teams }, { status: 200 });
};

// Create a team
const handlePOST = async (req: Request, { body }: Input) => {
  const { name } = validateWithSchema(createTeamSchema, body);

  const user = await getCurrentUser();
  const slug = slugify(name);

  if (await isTeamExists(slug)) {
    throw new ApiError(400, 'A team with the slug already exists.');
  }

  const team = await createTeam({
    userId: user.id,
    name,
    slug,
  });

  recordMetric('team.created');

  return NextResponse.json({ data: team }, { status: 200 });
};

const handlers = methods('GET, POST', { GET: handleGET, POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
