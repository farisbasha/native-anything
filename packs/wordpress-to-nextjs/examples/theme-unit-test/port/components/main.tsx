// What <main> holds for each kind of page (index.php, archive.php, search.php, single.php, page.php, 404.php).
// GPL-2.0-or-later, see LICENSE.
import type { Route } from '../lib/route';
import { listOf } from '../lib/route';
import { pageOf } from '../lib/site';
import { ArchiveHeader, EntryExcerpt, NothingFound, NotFoundMain, Pagination, SearchHeader, Single } from './theme';

export function Main({ route }: { route: Route }) {
  if (route.kind === 'single') return <Single post={route.post} page={route.page} />;
  if (route.kind !== 'list') return <NotFoundMain />;
  const l = route.listing;
  const all = listOf(l);
  const page = pageOf(all, route.paged);
  if (!page || all.length === 0)
    return <NothingFound search={l.kind === 'search'} q={l.kind === 'search' ? l.q : undefined} />;
  const home = l.kind === 'home';
  return (
    <>
      {l.kind === 'search' ? <SearchHeader q={l.q} found={all.length} /> : !home && <ArchiveHeader listing={l} />}
      {page.items.map((p) => (
        <EntryExcerpt key={p.id} post={p} home={home && route.paged === 1} />
      ))}
      <Pagination paged={route.paged} total={page.total} base={route.base} />
    </>
  );
}
