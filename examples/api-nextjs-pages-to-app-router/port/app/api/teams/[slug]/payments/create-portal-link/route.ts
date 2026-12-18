import { getSession } from '@/lib/session';
import { throwIfNoTeamAccess } from 'models/team';
import { stripe, getStripeCustomerId } from '@/lib/stripe';
import env from '@/lib/env';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handlePOST = async (req: Request, { query }: Input) => {
  const teamMember = await throwIfNoTeamAccess(query);
  const session = await getSession();
  const customerId = await getStripeCustomerId(teamMember, session);

  const { url } = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${env.appUrl}/teams/${teamMember.team.slug}/billing`,
  });

  return NextResponse.json({ data: { url } }, { status: 200 });
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
