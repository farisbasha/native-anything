// Root layout of the pages answered by the server: an address with a query string (search, ?paged=, an author without posts),
// a search address, and every address that does not exist (404). proxy.ts passes the address in x-wp-target. GPL-2.0-or-later.
import { headers } from 'next/headers';

import { Document } from '../../../components/document';
import { resolve } from '../../../lib/route';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const target = (await headers()).get('x-wp-target') ?? '/';
  const [raw, ...q] = target.split('?');
  return <Document route={resolve(raw, q.join('?'))}>{children}</Document>;
}
