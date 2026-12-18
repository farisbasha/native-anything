import { getCookie } from 'cookies-next/server';
import { cookies } from 'next/headers';
import { getSession } from '@/lib/session';
import { sessionTokenCookieName } from '@/lib/nextAuth';
import { findManySessions } from 'models/session';
import { NextResponse } from 'next/server';
import { methods } from '@/lib/route';

// Fetch all sessions for the current user
const handleGET = async () => {
  const session = await getSession();
  const sessionToken = await getCookie(sessionTokenCookieName, { cookies });

  let sessions = await findManySessions({
    where: {
      userId: session?.user.id,
    },
  });

  sessions.map(
    (session) => (session['isCurrent'] = session.sessionToken === sessionToken)
  );

  // Sort sessions by most recent
  sessions = sessions.sort(
    (a, b) => Number(new Date(b.expires)) - Number(new Date(a.expires))
  );

  return NextResponse.json({ data: sessions }, { status: 200 });
};

const handlers = methods('GET', { GET: handleGET });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
