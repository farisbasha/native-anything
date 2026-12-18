import { routeOf } from '@/lib/site';
import { RouteTemplate } from '@/templates/templates';

// `/`: the first index page of createPages.
export default function Home() {
  const route = routeOf('/');
  return route ? <RouteTemplate route={route} /> : null;
}
