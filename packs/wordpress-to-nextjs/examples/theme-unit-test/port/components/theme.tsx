import { Fragment } from 'react';

// Twenty Twenty-One's templates (header.php, footer.php, template-parts/*, comments.php, 404.php, search.php) as React server
// components. GPL-2.0-or-later (a port of the theme), see LICENSE.
import type { Comment, Post } from '../lib/content';
import { site, url } from '../lib/content';
import type { Listing } from '../lib/route';
import { index } from '../lib/site';
import { fmtDate, fmtTime, iso, monthName } from './dates';
import { Icon, socialSvg } from './icons';
import { Html, Menu, PostedOn, PostThumbnail, SearchForm, Taxonomies } from './parts';

const blogName = () => site().site.name;

export function SiteHeader({ frontPage, current }: { frontPage: boolean; current?: Post }) {
  const s = site().site;
  return (
    <header id="masthead" className="site-header has-title-and-tagline has-menu">
      <div className="site-branding">
        {frontPage ? (
          <h1 className="site-title">{s.name}</h1>
        ) : (
          <p className="site-title">
            <a href={url('/')} rel="home">
              {s.name}
            </a>
          </p>
        )}
        <p className="site-description">{s.description}</p>
      </div>
      <nav id="site-navigation" className="primary-navigation" aria-label="Primary menu">
        <div className="menu-button-container">
          <button id="primary-mobile-menu" className="button" aria-controls="primary-menu-list" aria-expanded="false">
            <span className="dropdown-icon open">
              Menu <Icon name="menu" />
            </span>
            <span className="dropdown-icon close">
              Close <Icon name="close" />
            </span>
          </button>
        </div>
        <div className="primary-menu-container">
          <ul id="primary-menu-list" className="menu-wrapper">
            <Menu location="primary" current={current} />
          </ul>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter({ frontPage, currentTerm }: { frontPage: boolean; currentTerm?: number }) {
  const s = site();
  const footerMenu = s.menus.menus.find((m) => m.id === s.menus.locations.footer);
  return (
    <>
      <Widgets currentTerm={currentTerm} />
      <footer id="colophon" className="site-footer">
        {footerMenu && (
          <nav aria-label="Secondary menu" className="footer-navigation">
            <ul className="footer-navigation-wrapper">
              {footerMenu.items
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((it) => (
                  <li key={it.id} id={`menu-item-${it.id}`} className={`menu-item menu-item-type-${it.type} menu-item-object-${it.object} menu-item-${it.id}`}>
                    <a href={it.url} dangerouslySetInnerHTML={{ __html: `${socialSvg(it.url)}<span class="screen-reader-text">${it.title}</span>` }} />
                  </li>
                ))}
            </ul>
          </nav>
        )}
        <div className="site-info">
          <div className="site-name">{frontPage ? blogName() : <a href={url('/')}>{blogName()}</a>}</div>
          <div className="powered-by">
            Proudly powered by <a href="https://wordpress.org/">WordPress</a>.
          </div>
        </div>
      </footer>
    </>
  );
}

/** The classes of a category in the Categories block: the current one, its parent and its ancestors (Walker_Category). */
function catClass(id: number, current?: number): string {
  const c = ['cat-item', `cat-item-${id}`];
  if (current === id) c.push('current-cat');
  const ix = index();
  const cur = current ? ix.termsById.get(current) : undefined;
  if (cur && cur.taxonomy === 'category') {
    if (cur.parent === id) c.push('current-cat-parent');
    for (let p = cur.parent; p; p = ix.termsById.get(p)?.parent ?? 0) if (p === id) c.push('current-cat-ancestor');
  }
  return c.join(' ');
}

/** The footer widget area: the five block widgets of the site, built from the content (core blocks' markup). */
function Widgets({ currentTerm }: { currentTerm?: number }) {
  const ix = index();
  const s = site();
  const recent = ix.posts.slice(0, 5);
  const comments = s.comments
    .filter((c) => ix.byId.get(c.post)?.status === 'publish')
    .sort((a, b) => (a.dateGmt < b.dateGmt ? 1 : a.dateGmt > b.dateGmt ? -1 : b.id - a.id))
    .slice(0, 5);
  const months = [...new Set(ix.posts.map((p) => p.date.slice(0, 7)))].sort().reverse();
  const cats = s.terms
    .filter((t) => t.taxonomy === 'category' && t.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  const group = (title: string, body: React.ReactNode) => (
    <div className="wp-block-group">
      <div className="wp-block-group__inner-container is-layout-flow wp-block-group-is-layout-flow">
        <h2 className="wp-block-heading">{title}</h2>
        {body}
      </div>
    </div>
  );
  return (
    <aside className="widget-area">
      <section id="block-2" className="widget widget_block widget_search">
        <form role="search" method="get" action={url('/')} className="wp-block-search__button-outside wp-block-search__text-button wp-block-search">
          <label className="wp-block-search__label" htmlFor="wp-block-search__input-1">
            Search
          </label>
          <div className="wp-block-search__inside-wrapper">
            <input className="wp-block-search__input" id="wp-block-search__input-1" placeholder="" defaultValue="" type="search" name="s" required />
            <button aria-label="Search" className="wp-block-search__button wp-element-button" type="submit">
              Search
            </button>
          </div>
        </form>
      </section>
      <section id="block-3" className="widget widget_block">
        {group(
          'Recent Posts',
          <ul className="wp-block-latest-posts__list wp-block-latest-posts is-layout-flow wp-block-latest-posts-is-layout-flow">
            {recent.map((p) => (
              <li key={p.id}>
                <a className="wp-block-latest-posts__post-title" href={url(p.path ?? '/')} dangerouslySetInnerHTML={{ __html: p.title }} />
              </li>
            ))}
          </ul>,
        )}
      </section>
      <section id="block-4" className="widget widget_block">
        {group(
          'Recent Comments',
          <ol className="wp-block-latest-comments">
            {comments.map((c) => {
              const p = ix.byId.get(c.post) as Post;
              return (
                <li key={c.id} className="wp-block-latest-comments__comment">
                  <article>
                    <footer className="wp-block-latest-comments__comment-meta">
                      {c.authorUrl ? (
                        <a className="wp-block-latest-comments__comment-author" href={c.authorUrl}>
                          {c.author}
                        </a>
                      ) : (
                        <span className="wp-block-latest-comments__comment-author">{c.author}</span>
                      )}
                      {' on '}
                      <a className="wp-block-latest-comments__comment-link" href={url(`${p.path}#comment-${c.id}`)} dangerouslySetInnerHTML={{ __html: p.title }} />
                    </footer>
                  </article>
                </li>
              );
            })}
          </ol>,
        )}
      </section>
      <section id="block-5" className="widget widget_block">
        {group(
          'Archives',
          <ul className="wp-block-archives-list wp-block-archives">
            {months.map((m) => (
              <li key={m}>
                <a href={url(`/${m.replace('-', '/')}/`)}>{monthName(m.slice(0, 4), m.slice(5, 7))}</a>
              </li>
            ))}
          </ul>,
        )}
      </section>
      <section id="block-6" className="widget widget_block">
        {group(
          'Categories',
          <ul className="wp-block-categories-list wp-block-categories-taxonomy-category wp-block-categories">
            {cats.map((t) => (
              <li key={t.id} className={catClass(t.id, currentTerm)}>
                <a href={url(t.path)}>{t.name}</a>
              </li>
            ))}
          </ul>,
        )}
      </section>
    </aside>
  );
}

/** post_class() for this theme: the classes the article of a post carries. */
export function postClass(p: Post, extra: string[] = []): string {
  const ix = index();
  const c = [`post-${p.id}`, p.type, `type-${p.type}`, `status-${p.status}`];
  if (p.type === 'post') c.push(`format-${p.format}`);
  if (p.protected) c.push('post-password-required');
  if (p.featured && !p.protected) c.push('has-post-thumbnail');
  if (p.sticky && extra.includes('home')) c.push('sticky');
  c.push('hentry');
  for (const id of p.categories) c.push(`category-${ix.termsById.get(id)?.slug}`);
  for (const id of p.tags) c.push(`tag-${ix.termsById.get(id)?.slug}`);
  if (p.type === 'post' && p.format !== 'standard') c.push(`post_format-post-format-${p.format}`);
  c.push('entry');
  return c.join(' ');
}

/** The excerpt a listing shows for a post (template-parts/excerpt/excerpt-<format>.php). */
function ListingContent({ post }: { post: Post }) {
  const b = post.blocks ?? {};
  const excerpt = post.excerpt;
  const fmt = post.format;
  let html = excerpt;
  if (fmt === 'aside' || fmt === 'status') html = post.teaser;
  else if (fmt === 'gallery') html = (b['core/gallery:1'] ?? '') + excerpt;
  else if (fmt === 'image') html = (post.featured ? '' : (b['core/image:1'] ?? '')) + excerpt;
  else if (fmt === 'link') html = b['core/paragraph:1'] ?? post.teaser;
  else if (fmt === 'quote') html = b['core/quote:1'] ?? b['core/pullquote:1'] ?? excerpt;
  else if (fmt === 'chat') html = b['core/paragraph:2'] ?? excerpt;
  else if (fmt === 'audio') html = (b['core/audio:1'] ?? b['core/embed:1'] ?? b['core-embed/*:1'] ?? '') + excerpt;
  else if (fmt === 'video') html = (b['core/video:1'] ?? b['core/embed:1'] ?? b['core-embed/*:1'] ?? '') + excerpt;
  return <Html className="entry-content" html={html} />;
}

/** imageIndex: how many images the page showed before this post's: WordPress loads the first three eagerly, the first with
 * fetchpriority="high" (wp_get_loading_optimization_attributes, omit threshold 3). */
export function EntryExcerpt({ post, home, imageIndex = 99 }: { post: Post; home: boolean; imageIndex?: number }) {
  const titled = !(post.format === 'aside' || post.format === 'status');
  return (
    <article id={`post-${post.id}`} className={postClass(post, home ? ['home'] : [])}>
      {titled && (
        <header className="entry-header">
          <h2 className="entry-title default-max-width">
            <a href={url(post.path ?? '/')} dangerouslySetInnerHTML={{ __html: post.title }} />
          </h2>
          <PostThumbnail post={post} singular={false} first={imageIndex === 0} lazyAfter={imageIndex >= 3} />
        </header>
      )}
      <ListingContent post={post} />
      <footer className="entry-footer default-max-width">
        {post.type === 'post' && (
          <>
            {post.sticky && <p>Featured post</p>}
            {!titled && (
              <p>
                <a href={url(post.path ?? '/')}>
                  Continue reading <span className="screen-reader-text" dangerouslySetInnerHTML={{ __html: post.title }} />
                </a>
              </p>
            )}
            <PostedOn post={post} />
            <Taxonomies post={post} />
          </>
        )}
      </footer>
    </article>
  );
}

/** wp_link_pages() as single.php calls it, for a post split with <!--nextpage-->: written into .entry-content after the content. */
function pageLinks(post: Post, page: number): string {
  if (post.pages.length < 2) return '';
  const links = post.pages.map((_, i) =>
    i + 1 === page
      ? `<span class="post-page-numbers current" aria-current="page">Page ${i + 1}</span>`
      : `<a href="${url(i === 0 ? (post.path ?? '/') : `${post.path}${i + 1}/`)}" class="post-page-numbers">Page ${i + 1}</a>`,
  );
  return `<nav class="page-links" aria-label="Page">${links.join(' ')}</nav>`;
}

export function Single({ post, page }: { post: Post; page: number }) {
  const ix = index();
  const author = ix.authorsById.get(post.author);
  const isPost = post.type === 'post';
  return (
    <>
      <article id={`post-${post.id}`} className={postClass(post)}>
        <header className="entry-header alignwide">
          <h1 className="entry-title" dangerouslySetInnerHTML={{ __html: post.title }} />
          <PostThumbnail post={post} singular={true} first={true} />
        </header>
        <div className="entry-content" dangerouslySetInnerHTML={{ __html: (post.pages[page - 1] ?? '') + pageLinks(post, page) }} />
        {isPost && (
          <footer className="entry-footer default-max-width">
            <div className="posted-by">
              <PostedOn post={post} />
              {!author?.description && author && (
                <span className="byline">
                  {'By '}
                  <a href={url(author.path)} rel="author">
                    {author.displayName}
                  </a>
                </span>
              )}
            </div>
            <Taxonomies post={post} />
          </footer>
        )}
        {isPost && author?.description && (
          <div className="author-bio ">
            <div className="author-bio-content">
              <h2 className="author-title">By {author.displayName}</h2>
              <p className="author-description"> {author.description}</p>
              <a className="author-link" href={url(author.path)} rel="author">
                {`View all of ${author.displayName}'s posts.`}
              </a>
            </div>
          </div>
        )}
      </article>
      <Comments post={post} />
      {isPost && <PostNav post={post} />}
    </>
  );
}

/** The title the_post_navigation() prints: the_title filters without the "Protected: " prefix; an empty title gets the label. */
export const navTitle = (p: Post, label: string) => (p.titleRaw === '' ? label : p.title.replace(/^(Protected|Private): /, ''));

function PostNav({ post }: { post: Post }) {
  const list = index().posts;
  const i = list.indexOf(post);
  const newer = list[i - 1];
  const older = list[i + 1];
  if (!newer && !older) return null;
  return (
    <nav className="navigation post-navigation" aria-label="Posts">
      <h2 className="screen-reader-text">Post navigation</h2>
      <div className="nav-links">
        {older && (
          <div className="nav-previous">
            <a href={url(older.path ?? '/')} rel="prev">
              <p className="meta-nav">
                <Icon name="arrow_left" />
                Previous post
              </p>
              <p className="post-title" dangerouslySetInnerHTML={{ __html: navTitle(older, 'Previous Post') }} />
            </a>
          </div>
        )}
        {newer && (
          <div className="nav-next">
            <a href={url(newer.path ?? '/')} rel="next">
              <p className="meta-nav">
                Next post
                <Icon name="arrow_right" />
              </p>
              <p className="post-title" dangerouslySetInnerHTML={{ __html: navTitle(newer, 'Next Post') }} />
            </a>
          </div>
        )}
      </div>
    </nav>
  );
}

function Comments({ post }: { post: Post }) {
  const all = (index().comments.get(post.id) ?? []).slice().sort((a, b) => (a.dateGmt < b.dateGmt ? -1 : a.dateGmt > b.dateGmt ? 1 : a.id - b.id));
  if (post.protected) return null;
  if (!all.length && post.commentStatus !== 'open') return null;
  const kids = (parent: number) => all.filter((c) => c.parent === parent);
  const maxDepth = Number(site().site.options.thread_comments_depth ?? 5);
  /** A comment's replies at the last depth: all its descendants in order, shown after it at the same depth. */
  const descendants = (id: number): Comment[] => kids(id).flatMap((k) => [k, ...descendants(k.id)]);
  let n = 0;
  const top = { even: 0 };
  const item = (c: Comment, depth: number, threadOddEven: string): React.ReactNode => {
    const oddEven = n++ % 2 === 0 ? 'even' : 'odd alt';
    const sub = kids(c.id);
    const cls = ['comment', ...(c.type === 'pingback' ? ['pingback'] : []), oddEven, ...(depth === 1 ? [threadOddEven] : []), `depth-${depth}`];
    if (sub.length) cls.push('parent');
    if (c.type === 'pingback' || c.type === 'trackback')
      return (
        <li key={c.id} id={`comment-${c.id}`} className={cls.join(' ')}>
          <div className="comment-body">
            {'Pingback: '}
            {c.authorUrl ? (
              <a href={c.authorUrl} className="url" rel="ugc external nofollow" dangerouslySetInnerHTML={{ __html: c.author }} />
            ) : (
              c.author
            )}{' '}
          </div>
        </li>
      );
    return (
      <li key={c.id} id={`comment-${c.id}`} className={cls.join(' ')}>
        <article id={`div-comment-${c.id}`} className="comment-body">
          <footer className="comment-meta">
            <div className="comment-author vcard">
              <b className="fn">
                {c.authorUrl ? (
                  <a href={c.authorUrl} className="url" rel="ugc external nofollow">
                    {c.author}
                  </a>
                ) : (
                  c.author
                )}
              </b>{' '}
              <span className="says">says:</span>
            </div>
            <div className="comment-metadata">
              <a href={url(`${post.path}#comment-${c.id}`)}>
                <time dateTime={iso(c.date)}>
                  {`${fmtDate(c.date)} at ${fmtTime(c.date)}`}
                </time>
              </a>
            </div>
          </footer>
          <Html className="comment-content" html={c.content} />
        </article>
        {sub.length > 0 && depth < maxDepth && <ol className="children">{sub.flatMap((k) => itemAt(k, depth + 1, ''))}</ol>}
      </li>
    );
  };
  /** At the last depth WordPress closes the comment and lists its descendants after it, each at that depth. */
  const itemAt = (c: Comment, depth: number, tp: string): React.ReactNode[] =>
    depth >= maxDepth ? [item(c, depth, tp), ...descendants(c.id).map((d) => item(d, depth, ''))] : [item(c, depth, tp)];
  const count = all.length;
  return (
    <div id="comments" className={`comments-area default-max-width ${all.length ? 'show-avatars' : ''}`.replace('show-avatars', '')}>
      {count > 0 && (
        <>
          <h2 className="comments-title">{count === 1 ? '1 comment' : `${count} comments`}</h2>
          <ol className="comment-list">
            {kids(0).map((c) => {
              const tp = top.even++ % 2 === 0 ? 'thread-even' : 'thread-odd thread-alt';
              return itemAt(c, 1, tp);
            })}
          </ol>
        </>
      )}
      {post.commentStatus !== 'open' && <p className="no-comments">Comments are closed.</p>}
    </div>
  );
}

export function ArchiveHeader({ listing }: { listing: Listing }) {
  let title: React.ReactNode = null;
  let description = '';
  if (listing.kind === 'term') {
    const t = listing.term;
    if (t.taxonomy === 'post_format') {
      const names: Record<string, string> = { aside: 'Asides', gallery: 'Galleries', image: 'Images', video: 'Videos', quote: 'Quotes', link: 'Links', status: 'Statuses', audio: 'Audio', chat: 'Chats' };
      title = names[t.slug.replace('post-format-', '')] ?? t.name;
    } else
      title = (
        <>
          {t.taxonomy === 'category' ? 'Category: ' : 'Tag: '}
          <span>{t.name}</span>
        </>
      );
    description = t.description;
  } else if (listing.kind === 'author')
    title = (
      <>
        Author: <span>{listing.author.displayName}</span>
      </>
    );
  else if (listing.kind === 'date') {
    const { y, m, d } = listing;
    title = d ? (
      <>
        Day: <span>{fmtDate(`${y}-${m}-${d}`)}</span>
      </>
    ) : m ? (
      <>
        Month: <span>{monthName(y, m)}</span>
      </>
    ) : (
      <>
        Year: <span>{y}</span>
      </>
    );
  }
  return (
    <header className="page-header alignwide">
      <h1 className="page-title">{title}</h1>
      {description && <Html className="archive-description" html={`<p>${description}</p>\n`} />}
    </header>
  );
}

export function SearchHeader({ q, found }: { q: string; found: number }) {
  return (
    <>
      <header className="page-header alignwide">
        <h1 className="page-title">
          Results for &quot;<span className="page-description search-term">{q}</span>&quot;
        </h1>
      </header>
      <div className="search-result-count default-max-width">
        {`We found ${found} ${found === 1 ? 'result' : 'results'} for your search.`}
      </div>
    </>
  );
}

export function NothingFound({ search, q }: { search: boolean; q?: string }) {
  return (
    <section className="no-results not-found">
      <header className="page-header alignwide">
        {search ? (
          <h1 className="page-title">
            Results for &quot;<span className="page-description search-term">{q}</span>&quot;
          </h1>
        ) : (
          <h1 className="page-title">Nothing here</h1>
        )}
      </header>
      <div className="page-content default-max-width">
        {search ? (
          <p>Sorry, but nothing matched your search terms. Please try again with some different keywords.</p>
        ) : (
          <p>It seems we can’t find what you’re looking for. Perhaps searching can help.</p>
        )}
        <SearchForm id="search-form-1" value={q} />
      </div>
    </section>
  );
}

export function NotFoundMain() {
  return (
    <>
      <header className="page-header alignwide">
        <h1 className="page-title">Nothing here</h1>
      </header>
      <div className="error-404 not-found default-max-width">
        <div className="page-content">
          <p>It looks like nothing was found at this location. Maybe try a search?</p>
          <SearchForm id="search-form-1" />
        </div>
      </div>
    </>
  );
}

/** the_posts_pagination() as the theme calls it: prev/next with icons, mid_size 0, "Page n" labels. */
export function Pagination({ paged, total, base, query = '' }: { paged: number; total: number; base: string; query?: string }) {
  if (total < 2) return null;
  const href = (n: number) => url(n === 1 ? base : `${base}page/${n}/`) + query;
  const items: React.ReactNode[] = [];
  let dots = false;
  for (let n = 1; n <= total; n++) {
    if (n === paged) {
      items.push(
        <span key={n} aria-current="page" className="page-numbers current">
          {`Page ${n}`}
        </span>,
      );
      dots = true;
    } else if (n === 1 || n === total || Math.abs(n - paged) <= 0) {
      items.push(
        <a key={n} className="page-numbers" href={href(n)}>
          {`Page ${n}`}
        </a>,
      );
      dots = true;
    } else if (dots) {
      items.push(
        <span key={`d${n}`} className="page-numbers dots">
          …
        </span>,
      );
      dots = false;
    }
  }
  return (
    <nav className="navigation pagination" aria-label="Posts pagination">
      <h2 className="screen-reader-text">Posts pagination</h2>
      <div className="nav-links">
        {paged > 1 && (
          <a className="prev page-numbers" href={href(paged - 1)}>
            <Icon name="arrow_left" />{' '}
            <span className="nav-prev-text">
              Newer <span className="nav-short">posts</span>
            </span>
          </a>
        )}
        {items.map((it, i) => (
          <Fragment key={`s${i}`}>
            {i > 0 || paged > 1 ? '\n' : ''}
            {it}
          </Fragment>
        ))}
        {paged < total && '\n'}
        {paged < total && (
          <a className="next page-numbers" href={href(paged + 1)}>
            <span className="nav-next-text">
              Older <span className="nav-short">posts</span>
            </span>{' '}
            <Icon name="arrow_right" />
          </a>
        )}
      </div>
    </nav>
  );
}
