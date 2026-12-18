import { ApiError } from '@/lib/errors';
import { sendAudit } from '@/lib/retraced';
import {
  createWebhook,
  deleteWebhook,
  findOrCreateApp,
  createEventType,
  listWebhooks,
} from '@/lib/svix';
import { throwIfNoTeamAccess } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import { EndpointIn } from 'svix';
import { recordMetric } from '@/lib/metrics';
import env from '@/lib/env';
import {
  deleteWebhookSchema,
  validateWithSchema,
  webhookEndpointSchema,
} from '@/lib/zod';
import { NextResponse } from 'next/server';
import { anyMethod, methodNotAllowed, type Input } from '@/lib/route';

// Create a Webhook endpoint
const handlePOST = async (req: Request, { query, body }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  throwIfNotAllowed(teamMember, 'team_webhook', 'create');

  const { name, url, eventTypes } = validateWithSchema(
    webhookEndpointSchema,
    body
  );
  const app = await findOrCreateApp(teamMember.team.name, teamMember.team.id);

  // TODO: The endpoint URL must be HTTPS.

  const data: EndpointIn = {
    description: name,
    url,
    version: 1,
  };

  if (eventTypes.length) {
    data['filterTypes'] = eventTypes;
  }

  for (const eventType of eventTypes) {
    await createEventType(eventType);
  }

  if (!app) {
    throw new ApiError(400, 'Bad request.');
  }

  const endpoint = await createWebhook(app.id, data);

  sendAudit({
    action: 'webhook.create',
    crud: 'c',
    user: teamMember.user,
    team: teamMember.team,
  });

  recordMetric('webhook.created');

  return NextResponse.json({ data: endpoint }, { status: 200 });
};

// Get all webhooks created by a team
const handleGET = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  throwIfNotAllowed(teamMember, 'team_webhook', 'read');

  const app = await findOrCreateApp(teamMember.team.name, teamMember.team.id);

  if (!app) {
    throw new ApiError(400, 'Bad request. Please add a Svix API key.');
  }

  const webhooks = await listWebhooks(app.id);

  recordMetric('webhook.fetched');

  return NextResponse.json({ data: webhooks?.data || [] }, { status: 200 });
};

// Delete a webhook
const handleDELETE = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  throwIfNotAllowed(teamMember, 'team_webhook', 'delete');

  const { webhookId } = validateWithSchema(
    deleteWebhookSchema,
    query as { webhookId: string }
  );

  const app = await findOrCreateApp(teamMember.team.name, teamMember.team.id);

  if (!app) {
    throw new ApiError(400, 'Bad request.');
  }

  if (app.uid != teamMember.team.id) {
    throw new ApiError(400, 'Bad request.');
  }

  await deleteWebhook(app.id, webhookId);

  sendAudit({
    action: 'webhook.delete',
    crud: 'd',
    user: teamMember.user,
    team: teamMember.team,
  });

  recordMetric('webhook.removed');

  return NextResponse.json({ data: {} }, { status: 200 });
};

// The feature flag ran before the method switch, so every method goes through it.
const handlers = anyMethod(async (req: Request, input: Input) => {
  if (!env.teamFeatures.webhook) {
    throw new ApiError(404, 'Not Found');
  }

  switch (req.method) {
    case 'POST':
      return await handlePOST(req, input);
    case 'GET':
      return await handleGET(req, input);
    case 'DELETE':
      return await handleDELETE(req, input);
    default:
      return methodNotAllowed('POST, GET, DELETE', req.method);
  }
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
