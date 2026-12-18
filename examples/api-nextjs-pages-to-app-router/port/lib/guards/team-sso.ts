import { ApiError } from '../errors';
import { ssoManager } from '@/lib/jackson/sso/index';

type GuardOptions = {
  teamId: string;
  clientId: string | null;
};

// Extract the client ID from the request.
// `query` and `body` are what `req.query` and `req.body` were in the Pages Router route (lib/route.ts).
export const extractClientId = (
  method: string,
  query: Record<string, unknown>,
  body: any
) => {
  let clientId: string | null = null;

  if (method === 'GET' || method === 'DELETE') {
    clientId = query.clientID as string;
  } else if (method === 'PATCH') {
    clientId = body.clientID as string;
  }

  return clientId;
};

// Throw if the user is not allowed to access given SSO connection.
export const throwIfNoAccessToConnection = async ({
  teamId,
  clientId,
}: GuardOptions) => {
  if (!clientId) {
    return;
  }

  const sso = ssoManager();

  const connections = await sso.getConnections({
    clientID: clientId,
  });

  if (!connections || connections.length === 0) {
    return;
  }

  if (connections[0].tenant === teamId) {
    return;
  }

  throw new ApiError(
    403,
    `Forbidden. You don't have access to this sso connection.`
  );
};
