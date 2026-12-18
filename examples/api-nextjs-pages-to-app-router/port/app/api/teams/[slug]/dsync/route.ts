import env from '@/lib/env';
import { sendAudit } from '@/lib/retraced';
import { throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { ApiError } from '@/lib/errors';
import { dsyncManager } from '@/lib/jackson/dsync';
import {
  anyMethod,
  errorAnswer,
  methodNotAllowed,
  type Input,
} from '@/lib/route';
import { jsonAnswer } from '../../../_lib/pages-compat';

const dsync = dsyncManager();

const handleGET = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_dsync', 'read');

  const connections = await dsync.getConnections({
    tenant: teamMember.teamId,
  });

  return jsonAnswer(connections, 200);
};

const handlePOST = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_dsync', 'create');

  const connection = await dsync.createConnection({
    ...body,
    tenant: teamMember.teamId,
  });

  sendAudit({
    action: 'dsync.connection.create',
    crud: 'c',
    user: teamMember.user,
    team: teamMember.team,
  });

  return jsonAnswer(connection, 201);
};

// The feature flag ran before the method switch, so every method goes through it.
const handlers = anyMethod(
  async (req: Request, input: Input) => {
    if (!env.teamFeatures.dsync) {
      throw new ApiError(404, 'Not Found');
    }

    switch (req.method) {
      case 'GET':
        return await handleGET(req, input);
      case 'POST':
        return await handlePOST(req, input);

      default:
        return methodNotAllowed('GET, POST', req.method);
    }
  },
  (error: any) => {
    console.error(error);

    return errorAnswer(error);
  }
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
