import env from '@/lib/env';
import { throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { ApiError } from '@/lib/errors';
import { dsyncManager } from '@/lib/jackson/dsync';
import { sendAudit } from '@/lib/retraced';
import { throwIfNoAccessToDirectory } from '@/lib/guards/team-dsync';
import {
  anyMethod,
  errorAnswer,
  methodNotAllowed,
  type Input,
} from '@/lib/route';
import { jsonAnswer } from '../../../../_lib/pages-compat';

const dsync = dsyncManager();

const handleGET = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_dsync', 'read');

  const directoryId = query.directoryId as string;

  await throwIfNoAccessToDirectory({
    teamId: teamMember.team.id,
    directoryId,
  });

  const connection = await dsync.getConnectionById(directoryId);

  return jsonAnswer(connection, 200);
};

const handlePATCH = async (req: Request, { query, body: reqBody }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_dsync', 'read');

  await throwIfNoAccessToDirectory({
    teamId: teamMember.team.id,
    directoryId: query.directoryId as string,
  });

  const body = { ...query, ...reqBody };

  const connection = await dsync.updateConnection(body);

  return jsonAnswer(connection, 200);
};

const handleDELETE = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_dsync', 'delete');

  await throwIfNoAccessToDirectory({
    teamId: teamMember.team.id,
    directoryId: query.directoryId as string,
  });

  const data = await dsync.deleteConnection(query);

  sendAudit({
    action: 'dsync.connection.delete',
    crud: 'd',
    user: teamMember.user,
    team: teamMember.team,
  });

  return jsonAnswer(data, 200);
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
      case 'PATCH':
        return await handlePATCH(req, input);
      case 'DELETE':
        return await handleDELETE(req, input);
      default:
        return methodNotAllowed('GET, PATCH, DELETE', req.method);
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
