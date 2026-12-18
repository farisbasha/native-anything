import { getStripeCustomerId } from '@/lib/stripe';
import { getSession } from '@/lib/session';
import { throwIfNoTeamAccess } from 'models/team';
import { getAllServices } from 'models/service';
import { getAllPrices } from 'models/price';
import { getByCustomerId } from 'models/subscription';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handleGET = async (req: Request, { query }: Input) => {
  const session = await getSession();
  const teamMember = await throwIfNoTeamAccess(query);
  if (!session?.user?.id) {
    throw Error('Could not get user');
  }
  const customerId = await getStripeCustomerId(teamMember, session);

  const [subscriptions, products, prices] = await Promise.all([
    getByCustomerId(customerId),
    getAllServices(),
    getAllPrices(),
  ]);

  // create a unified object with prices associated with the product
  const productsWithPrices = products.map((product: any) => {
    product.prices = prices.filter((price) => price.serviceId === product.id);
    return product;
  });

  // Subscriptions with product and price
  const _subscriptions: any[] = subscriptions.map((subscription: any) => {
    const _price = prices.find((p) => p.id === subscription.priceId);
    if (!_price) {
      return undefined;
    }
    const subscriptionProduct = products.find((p) => p.id === _price.serviceId);

    return {
      ...subscription,
      product: subscriptionProduct,
      price: _price,
    };
  });

  return NextResponse.json(
    {
      data: {
        products: productsWithPrices,
        subscriptions: (_subscriptions || []).filter((s) => !!s),
      },
    },
    { status: 200 }
  );
};

const handlers = methods('GET', { GET: handleGET });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
