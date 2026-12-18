import Stripe from 'stripe';
import env from '@/lib/env';
import { updateTeam } from 'models/team';

// The Pages Router never loaded an API route while building; the App Router loads every route handler module to collect its
// configuration, and `new Stripe('')` throws ("Neither apiKey nor config.authenticator provided"), which failed `next build`.
// The client is created on first use instead (pack rule api.10).
let client: Stripe | undefined;

export const stripe = new Proxy({} as Stripe, {
  get(_target, property) {
    client ??= new Stripe(env.stripe.secretKey ?? '');

    return (client as any)[property];
  },
});

export async function getStripeCustomerId(teamMember, session?: any) {
  let customerId = '';
  if (!teamMember.team.billingId) {
    const customerData: {
      metadata: { teamId: string };
      email?: string;
    } = {
      metadata: {
        teamId: teamMember.teamId,
      },
    };
    if (session?.user?.email) {
      customerData.email = session?.user?.email;
    }
    const customer = await stripe.customers.create({
      ...customerData,
      name: session?.user?.name as string,
    });
    await updateTeam(teamMember.team.slug, {
      billingId: customer.id,
      billingProvider: 'stripe',
    });
    customerId = customer.id;
  } else {
    customerId = teamMember.team.billingId;
  }
  return customerId;
}
