import type { DirectorySyncRequest } from '@boxyhq/saml-jackson';

import env from '@/lib/env';
import jackson from '@/lib/jackson';
import { extractAuthToken } from '@/lib/server-common';
import { handleEvents } from '@/lib/jackson/dsyncEvents';
import { NextResponse } from 'next/server';
import { anyMethod, type Input } from '@/lib/route';
import { jsonAnswer, uncaughtAnswer } from '../../../_lib/pages-compat';

const handleSCIM = async (req: Request, { query, body }: Input) => {
  const { directorySync } = await jackson();

  const { method } = req;

  const directory = query.directory as string[];
  const [directoryId, path, resourceId] = directory;

  // Handle the SCIM API requests
  const request: DirectorySyncRequest = {
    method: method as string,
    body: body ? JSON.parse(body) : undefined,
    directoryId,
    resourceId,
    resourceType: path === 'Users' ? 'users' : 'groups',
    apiSecret: extractAuthToken(req),
    query: {
      count: query.count ? parseInt(query.count as string) : undefined,
      startIndex: query.startIndex
        ? parseInt(query.startIndex as string)
        : undefined,
      filter: query.filter as string,
    },
  };

  const { status, data } = await directorySync.requests.handle(
    request,
    handleEvents
  );

  return jsonAnswer(data, status);
};

// No method switch and no try/catch in the original: a throw is the API resolver's plain-text 500.
const handlers = anyMethod(async (req: Request, input: Input) => {
  if (!env.teamFeatures.dsync) {
    // The original sent this 404 without returning: the SCIM request was still handled (writes included),
    // but its answer could no longer be sent.
    try {
      await handleSCIM(req, input);
    } catch {
      // ignored, as the original's second answer was
    }

    return NextResponse.json(
      { error: { message: 'Not Found' } },
      { status: 404 }
    );
  }

  return await handleSCIM(req, input);
}, uncaughtAnswer);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
