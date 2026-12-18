import { createApiKey, fetchApiKeys } from 'models/apiKey';
import { getCurrentUserWithTeam, throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { recordMetric } from '@/lib/metrics';
import env from '@/lib/env';
import { ApiError } from '@/lib/errors';
import { createApiKeySchema, validateWithSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { anyMethod, methodNotAllowed, type Input } from '@/lib/route';

// Get API keys
const handleGET = async (req: Request, { query }: Input) => {
  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team_api_key', 'read');

  const apiKeys = await fetchApiKeys(user.team.id);

  recordMetric('apikey.fetched');

  return NextResponse.json({ data: apiKeys }, { status: 200 });
};

// Create an API key
const handlePOST = async (req: Request, { query, body }: Input) => {
  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team_api_key', 'create');

  const { name } = validateWithSchema(createApiKeySchema, body);

  const apiKey = await createApiKey({
    name,
    teamId: user.team.id,
  });

  recordMetric('apikey.created');

  return NextResponse.json({ data: { apiKey } }, { status: 201 });
};

// The feature flag and the team access check ran before the method switch, so every method goes through them.
const handlers = anyMethod(async (req: Request, input: Input) => {
  if (!env.teamFeatures.apiKey) {
    throw new ApiError(404, 'Not Found');
  }

  await throwIfNoTeamAccess(input.query);

  switch (req.method) {
    case 'GET':
      return await handleGET(req, input);
    case 'POST':
      return await handlePOST(req, input);
    default:
      return methodNotAllowed('GET, POST', req.method);
  }
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
