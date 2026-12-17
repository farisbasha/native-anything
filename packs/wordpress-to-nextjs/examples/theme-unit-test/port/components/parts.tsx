// The template parts of Twenty Twenty-One as React server components: the markup the theme writes, from the exported content.
// GPL-2.0-or-later (a port of the theme's templates), see LICENSE.
import type { Attachment, MenuItem, Post } from '../lib/content';
import { site, url } from '../lib/content';
import { index } from '../lib/site';
import { fmtDate, iso } from './dates';
import { Icon } from './icons';

/** HTML the export holds (content rendered by WordPress core), written as it is. */
export const Html = ({ html, as: Tag = 'div', ...rest }: { html: string; as?: 'div' | 'span' } & Record<string, unknown>) => (
  <Tag {...rest} dangerouslySetInnerHTML={{ __html: html }} />
);
/** HTML written without a wrapper element: a fragment the theme printed inline. */
export const Raw = ({ html }: { html: string }) => <Html html={html} style={{ display: 'contents' }} />;

export function Menu({ location }: { location: 'primary' | 'footer' }) {
  const s = site();
  const id = s.menus.locations[location];
  const menu = s.menus.menus.find((m) => m.id === id);
  if (!menu) return null;
  const items = menu.items.slice().sort((a, b) => a.order - b.order);
  const children = (parent: number) => items.filter((i) => i.parent === parent);
  const li = (it: MenuItem, depth: number) => {
    const kids = location === 'primary' ? children(it.id) : [];
    const cls = ['menu-item', `menu-item-type-${it.type}`, `menu-item-object-${it.object}`, ...it.classes];
    if (kids.length) cls.push('menu-item-has-children');
    cls.push(`menu-item-${it.id}`);
    return (
      <li key={it.id} id={`menu-item-${it.id}`} className={cls.join(' ')}>
        <a href={it.url} title={it.attrTitle || undefined} target={it.target || undefined} rel={it.xfn || undefined}>
          {location === 'footer' ? <span>{it.title}</span> : it.title}
        </a>
        {kids.length > 0 && depth === 0 && (
          <button className="sub-menu-toggle" aria-expanded="false" data-onclick="twentytwentyoneExpandSubMenu(this)">
            <span className="icon-plus">
              <Icon name="plus" size={18} />
            </span>
            <span className="icon-minus">
              <Icon name="minus" size={18} />
            </span>
            <span className="screen-reader-text">Open menu</span>
          </button>
        )}
        {kids.length > 0 && <ul className="sub-menu">{kids.map((k) => li(k, depth + 1))}</ul>}
      </li>
    );
  };
  return <>{children(0).map((i) => li(i, 0))}</>;
}

export function SearchForm({ id, value = '' }: { id: string; value?: string }) {
  return (
    <form role="search" method="get" className="search-form" action={url('/')}>
      <label htmlFor={id}>Search…</label>
      <input type="search" id={id} className="search-field" defaultValue={value} name="s" />
      <input type="submit" className="search-submit" value="Search" />
    </form>
  );
}

/** The image of an attachment at a registered size, with srcset and sizes as wp_get_attachment_image() writes them. */
export function AttachmentImage({ att, size, className, loading }: { att: Attachment; size: string; className: string; loading?: 'lazy' | false }) {
  const meta = att.meta;
  const dir = att.url.slice(0, att.url.lastIndexOf('/') + 1);
  const sz = meta?.sizes?.[size];
  const src = sz ? dir + sz.file : att.url;
  const width = sz?.width ?? meta?.width;
  const height = sz?.height ?? meta?.height;
  const ratio = (w: number, h: number) => w / h;
  const r = width && height ? ratio(width, height) : 0;
  const cands = [
    ...(meta?.width && meta.height ? [{ file: att.url, w: meta.width, h: meta.height }] : []),
    ...Object.values(meta?.sizes ?? {}).map((x) => ({ file: dir + x.file, w: x.width, h: x.height })),
  ].filter((c, i, a) => a.findIndex((d) => d.w === c.w) === i && Math.abs(ratio(c.w, c.h) - r) < 0.01 && c.w <= 2048);
  const srcSet = cands.length > 1 ? cands.map((c) => `${c.file} ${c.w}w`).join(', ') : undefined;
  return (
    <img
      width={width}
      height={height}
      src={src}
      className={className}
      alt={att.alt}
      loading={loading === false ? undefined : 'lazy'}
      decoding="async"
      srcSet={srcSet}
      sizes={srcSet && width ? `(max-width: ${width}px) 100vw, ${width}px` : undefined}
      style={{ width: '100%', height: `${width && height ? ((height / width) * 100).toFixed(2) : 'auto'}%`, maxWidth: width }}
    />
  );
}

export function PostThumbnail({ post, singular }: { post: Post; singular: boolean }) {
  if (!post.featured || post.protected) return null;
  const att = index().attachments.get(post.featured);
  if (!att) return null;
  const img = (
    <AttachmentImage att={att} size="post-thumbnail" className="attachment-post-thumbnail size-post-thumbnail wp-post-image" loading={singular ? false : 'lazy'} />
  );
  return (
    <figure className="post-thumbnail">
      {singular ? (
        img
      ) : (
        <a className="post-thumbnail-inner alignwide" href={url(post.path ?? '/')} aria-hidden="true" tabIndex={-1}>
          {img}
        </a>
      )}
      {att.caption && <Html as="span" className="wp-caption-text" html={att.caption} />}
    </figure>
  );
}

export function PostedOn({ post }: { post: Post }) {
  return (
    <span className="posted-on">
      Published{' '}
      <time className="entry-date published updated" dateTime={iso(post.date)}>
        {fmtDate(post.date)}
      </time>
    </span>
  );
}

export function Taxonomies({ post }: { post: Post }) {
  const ix = index();
  const cats = post.categories.map((c) => ix.termsById.get(c)).filter(Boolean);
  const tags = post.tags.map((c) => ix.termsById.get(c)).filter(Boolean);
  if (!cats.length && !tags.length) return null;
  const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  return (
    <div className="post-taxonomies">
      {cats.length > 0 && (
        <span className="cat-links">
          Categorized as{' '}
          {cats.sort(byName as never).map((t, i) => (
            <span key={t?.id} style={{ display: 'contents' }}>
              {i > 0 && ', '}
              <a href={url(t?.path ?? '/')} rel="category tag">
                {t?.name}
              </a>
            </span>
          ))}{' '}
        </span>
      )}
      {tags.length > 0 && (
        <span className="tags-links">
          Tagged{' '}
          {tags.sort(byName as never).map((t, i) => (
            <span key={t?.id} style={{ display: 'contents' }}>
              {i > 0 && ', '}
              <a href={url(t?.path ?? '/')} rel="tag">
                {t?.name}
              </a>
            </span>
          ))}
        </span>
      )}
    </div>
  );
}
