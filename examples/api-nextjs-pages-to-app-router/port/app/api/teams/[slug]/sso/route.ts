import env from '@/lib/env';
import { ApiError } from '@/lib/errors';
import { sendAudit } from '@/lib/retraced';
import { throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { ssoManager } from '@/lib/jackson/sso/index';
import {
  extractClientId,
  throwIfNoAccessToConnection,
} from '@/lib/guards/team-sso';
import {
  anyMethod,
  errorAnswer,
  methodNotAllowed,
  type Input,
} from '@/lib/route';
import { jsonAnswer } from '../../../_lib/pages-compat';

const sso = ssoManager();

// Get the SSO connection for the team.
const handleGET = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_sso', 'read');

  if ('clientID' in query) {
    await throwIfNoAccessToConnection({
      teamId: teamMember.teamId,
      clientId: extractClientId(req.method, query, body),
    });
  }

  const params =
    'clientID' in query
      ? { clientID: query.clientID as string }
      : { tenant: teamMember.teamId, product: env.jackson.productId };

  const connections = await sso.getConnections(params);

  return jsonAnswer(connections, 200);
};

// Create a SSO connection for the team
const handlePOST = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_sso', 'create');

  const connection = await sso.createConnection({
    ...body,
    defaultRedirectUrl: env.jackson.sso.callback + env.jackson.sso.idpLoginPath,
    redirectUrl: env.jackson.sso.callback,
    product: env.jackson.productId,
    tenant: teamMember.teamId,
  });

  sendAudit({
    action: 'sso.connection.create',
    crud: 'c',
    user: teamMember.user,
    team: teamMember.team,
  });

  return jsonAnswer(connection, 201);
};

const handlePATCH = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_sso', 'create');

  await throwIfNoAccessToConnection({
    teamId: teamMember.teamId,
    clientId: extractClientId(req.method, query, body),
  });

  await sso.updateConnection({
    ...body,
    tenant: teamMember.teamId,
    product: env.jackson.productId,
  });

  sendAudit({
    action: 'sso.connection.patch',
    crud: 'u',
    user: teamMember.user,
    team: teamMember.team,
  });

  return new Response(null, { status: 204 });
};

const handleDELETE = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);

  throwIfNotAllowed(teamMember, 'team_sso', 'delete');

  await throwIfNoAccessToConnection({
    teamId: teamMember.teamId,
    clientId: extractClientId(req.method, query, body),
  });

  await sso.deleteConnection({ ...(query as any) });

  sendAudit({
    action: 'sso.connection.delete',
    crud: 'c',
    user: teamMember.user,
    team: teamMember.team,
  });

  return new Response(null, { status: 204 });
};

// The feature flag ran before the method switch, so every method goes through it.
const handlers = anyMethod(
  async (req: Request, input: Input) => {
    if (!env.teamFeatures.sso) {
      throw new ApiError(404, 'Not Found');
    }

    switch (req.method) {
      case 'GET':
        return await handleGET(req, input);
      case 'POST':
        return await handlePOST(req, input);
      case 'PATCH':
        return await handlePATCH(req, input);
      case 'DELETE':
        return await handleDELETE(req, input);
      default:
        return methodNotAllowed('GET, POST, PATCH, DELETE', req.method);
    }
  },
  (err: any) => {
    console.error(err);

    return errorAnswer(err);
  }
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
