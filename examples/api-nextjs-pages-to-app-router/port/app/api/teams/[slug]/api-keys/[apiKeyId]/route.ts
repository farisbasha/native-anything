import { deleteApiKey } from 'models/apiKey';
import { getCurrentUserWithTeam, throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { recordMetric } from '@/lib/metrics';
import env from '@/lib/env';
import { ApiError } from '@/lib/errors';
import { deleteApiKeySchema, validateWithSchema } from '@/lib/zod';
import { throwIfNoAccessToApiKey } from '@/lib/guards/team-api-key';
import { anyMethod, methodNotAllowed, type Input } from '@/lib/route';

// Delete an API key
const handleDELETE = async (req: Request, { query }: Input) => {
  const user = await getCurrentUserWithTeam(query);

  throwIfNotAllowed(user, 'team_api_key', 'delete');

  const { apiKeyId } = validateWithSchema(deleteApiKeySchema, query);

  await throwIfNoAccessToApiKey(apiKeyId, user.team.id);

  await deleteApiKey(apiKeyId);

  recordMetric('apikey.removed');

  return new Response(null, { status: 204 });
};

// The feature flag and the team access check ran before the method switch, so every method goes through them.
const handlers = anyMethod(async (req: Request, input: Input) => {
  if (!env.teamFeatures.apiKey) {
    throw new ApiError(404, 'Not Found');
  }

  await throwIfNoTeamAccess(input.query);

  switch (req.method) {
    case 'DELETE':
      return await handleDELETE(req, input);
    default:
      return methodNotAllowed('DELETE', req.method);
  }
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
