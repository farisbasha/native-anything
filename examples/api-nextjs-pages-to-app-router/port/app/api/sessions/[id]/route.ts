import { getSession } from '@/lib/session';
import { deleteSession, findFirstSessionOrThrown } from 'models/session';
import { validateWithSchema, deleteSessionSchema } from '@/lib/zod';
import { methods, type Input } from '@/lib/route';

// Delete a session for the current user
const handleDELETE = async (req: Request, { query }: Input) => {
  const { id } = validateWithSchema(deleteSessionSchema, query);

  const session = await getSession();

  await findFirstSessionOrThrown({
    where: {
      id,
      userId: session?.user.id,
    },
  });

  await deleteSession({
    where: {
      id,
    },
  });

  return new Response(null, { status: 204 });
};

const handlers = methods('DELETE', { DELETE: handleDELETE });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
