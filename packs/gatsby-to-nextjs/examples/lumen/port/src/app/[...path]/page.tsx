import { notFound } from 'next/navigation';
import { routeOf, site } from '@/lib/site';
import { RouteTemplate } from '@/templates/templates';

// Every page createPages made (posts, pages, tags, categories, their pagination, the lists), from the route table the content
// step wrote: generateStaticParams lists the same paths, so the export has the same files.
export const dynamicParams = false;

export function generateStaticParams() {
  return site()
    .routes.filter((r) => r.path !== '/')
    .map((r) => ({ path: r.path.split('/').filter(Boolean) }));
}

export default async function CatchAll({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const route = routeOf(`/${path.map(decodeURIComponent).join('/')}/`);
  if (!route) notFound();
  return <RouteTemplate route={route} />;
}
