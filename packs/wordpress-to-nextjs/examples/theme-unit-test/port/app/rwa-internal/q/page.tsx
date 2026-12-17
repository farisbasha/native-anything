// GPL-2.0-or-later, see LICENSE.
import { headers } from 'next/headers';

import { Main } from '../../../components/main';
import { resolve } from '../../../lib/route';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const target = (await headers()).get('x-wp-target') ?? '/';
  const [raw, ...q] = target.split('?');
  const r = resolve(raw, q.join('?'));
  return <Main route={r} />;
}
