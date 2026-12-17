// Every page of the site that has an address without a query string, generated at build time from the export.
// GPL-2.0-or-later, see LICENSE.
import { notFound } from 'next/navigation';

import { Main } from '../../components/main';
import { pathOf, segmentsOf, staticPaths } from '../../lib/paths';
import { resolve } from '../../lib/route';

export const dynamicParams = false;

export function generateStaticParams() {
  return staticPaths().map((p) => ({ slug: segmentsOf(p) }));
}

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const r = resolve(pathOf(slug));
  if (r.kind !== 'single' && r.kind !== 'list') notFound();
  return <Main route={r} />;
}
