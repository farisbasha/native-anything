import { ApiError } from '@/lib/errors';
import { sendAudit } from '@/lib/retraced';
import { findOrCreateApp, findWebhook, updateWebhook } from '@/lib/svix';
import { throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { EndpointIn } from 'svix';
import { recordMetric } from '@/lib/metrics';
import env from '@/lib/env';
import {
  getWebhookSchema,
  updateWebhookEndpointSchema,
  validateWithSchema,
} from '@/lib/zod';
import { NextResponse } from 'next/server';
import { anyMethod, methodNotAllowed, type Input } from '@/lib/route';

// Get a Webhook
const handleGET = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  throwIfNotAllowed(teamMember, 'team_webhook', 'read');

  const { endpointId } = validateWithSchema(
    getWebhookSchema,
    query as {
      endpointId: string;
    }
  );

  const app = await findOrCreateApp(teamMember.team.name, teamMember.team.id);

  if (!app) {
    throw new ApiError(200, 'Bad request.');
  }

  const webhook = await findWebhook(app.id, endpointId as string);

  recordMetric('webhook.fetched');

  return NextResponse.json({ data: webhook }, { status: 200 });
};

// Update a Webhook
const handlePUT = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  throwIfNotAllowed(teamMember, 'team_webhook', 'update');

  const { name, url, eventTypes, endpointId } = validateWithSchema(
    updateWebhookEndpointSchema,
    {
      ...query,
      ...body,
    }
  );

  const app = await findOrCreateApp(teamMember.team.name, teamMember.team.id);

  if (!app) {
    throw new ApiError(200, 'Bad request.');
  }

  const data: EndpointIn = {
    description: name,
    url,
    version: 1,
  };

  if (eventTypes.length > 0) {
    data['filterTypes'] = eventTypes;
  }
  // Checks if the webhook exists or throws an error
  await findWebhook(app.id, endpointId);

  const webhook = await updateWebhook(app.id, endpointId, data);

  sendAudit({
    action: 'webhook.update',
    crud: 'u',
    user: teamMember.user,
    team: teamMember.team,
  });

  recordMetric('webhook.updated');

  return NextResponse.json({ data: webhook }, { status: 200 });
};

// The feature flag ran before the method switch, so every method goes through it.
const handlers = anyMethod(
  async (req: Request, input: Input) => {
    if (!env.teamFeatures.webhook) {
      throw new ApiError(404, 'Not Found');
    }

    switch (req.method) {
      case 'GET':
        return await handleGET(req, input);
      case 'PUT':
        return await handlePUT(req, input);
      default:
        return methodNotAllowed('GET, PUT', req.method);
    }
  },
  // The original's catch: Svix' `body.detail` first, and `err.code` as a status when there is no `err.status`.
  (err: any) => {
    const message = err?.body?.detail || err.message || 'Something went wrong';
    const status = err.status || err.code || 500;

    return NextResponse.json({ error: { message } }, { status });
  }
);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
