// The template parts of Twenty Twenty-One as React server components: the markup the theme writes, from the exported content.
// GPL-2.0-or-later (a port of the theme's templates), see LICENSE.
import { Fragment } from 'react';

import type { Attachment, MenuItem, Post } from '../lib/content';
import { site, url } from '../lib/content';
import { index } from '../lib/site';
import { fmtDate, iso } from './dates';
import { Icon } from './icons';

/** HTML the export holds (content rendered by WordPress core), written as it is. */
export const Html = ({ html, as: Tag = 'div', ...rest }: { html: string; as?: 'div' | 'span' } & Record<string, unknown>) => (
  <Tag {...rest} dangerouslySetInnerHTML={{ __html: html }} />
);

/**
 * The classes WordPress gives each menu item for the page being shown (_wp_menu_item_classes_by_context()): the current item, its
 * menu ancestors and parents, and the items of the page's ancestors. Only page items and a singular page or post are handled: the
 * menus of this site hold pages only.
 */
function contextClasses(items: MenuItem[], current?: Post): Map<number, string[]> {
  const out = new Map<number, string[]>(items.map((i) => [i.id, ['menu-item', `menu-item-type-${i.type}`, `menu-item-object-${i.object}`, ...i.classes]]));
  if (!current) return out;
  const ancestorItems = new Set<number>();
  const parentItems = new Set<number>();
  const parentObjects = new Set<number>();
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const it of items) {
    if (it.type === 'post_type' && it.objectId === current.id) {
      const c = out.get(it.id) as string[];
      c.push('current-menu-item');
      for (let a = it.parent; a && !ancestorItems.has(a); a = byId.get(a)?.parent ?? 0) ancestorItems.add(a);
      if (it.object === 'page') c.push('page_item', `page-item-${it.objectId}`, 'current_page_item');
      parentItems.add(it.parent);
      parentObjects.add((it as MenuItem & { postParent?: number }).postParent ?? 0);
    }
  }
  const pageAncestors = new Set<number>();
  for (let p = current.parent; p; p = index().byId.get(p)?.parent ?? 0) pageAncestors.add(p);
  for (const it of items) {
    const c = out.get(it.id) as string[];
    if (it.type === 'post_type' && pageAncestors.has(it.objectId) && it.objectId !== current.id) c.push(`current-${current.type}-ancestor`);
    if (ancestorItems.has(it.id)) c.push('current-menu-ancestor');
    if (parentItems.has(it.id)) c.push('current-menu-parent');
    if (it.objectId && parentObjects.has(it.objectId)) c.push(`current-${it.object}-parent`);
    if (it.type === 'post_type' && it.object === 'page') {
      if (c.includes('current-menu-parent')) c.push('current_page_parent');
      if (c.includes('current-menu-ancestor')) c.push('current_page_ancestor');
    }
  }
  return out;
}

export function Menu({ location, current }: { location: 'primary' | 'footer'; current?: Post }) {
  const s = site();
  const id = s.menus.locations[location];
  const menu = s.menus.menus.find((m) => m.id === id);
  if (!menu) return null;
  const items = menu.items.slice().sort((a, b) => a.order - b.order);
  const classes = contextClasses(items, current);
  const children = (parent: number) => items.filter((i) => i.parent === parent);
  const li = (it: MenuItem, depth: number) => {
    const kids = location === 'primary' ? children(it.id) : [];
    const cls = [...new Set(classes.get(it.id) ?? [])];
    if (kids.length) cls.push('menu-item-has-children');
    cls.push(`menu-item-${it.id}`);
    return (
      <li key={it.id} id={`menu-item-${it.id}`} className={cls.join(' ')}>
        <a
          href={it.url}
          title={it.attrTitle || undefined}
          target={it.target || undefined}
          rel={it.xfn || undefined}
          aria-current={cls.includes('current-menu-item') ? 'page' : undefined}
        >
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

/**
 * The image of an attachment at a registered size, as wp_get_attachment_image() writes it with the theme's attribute filter:
 * srcset (this size first, then the registered sizes, then the full image: those of the same ratio up to 2048 px), sizes, and the
 * theme's inline style from the full image (width:100%;height:<h/w>%;max-width:<w>px). `first` is WordPress's loading optimisation
 * for the first image of the page: fetchpriority="high" instead of loading="lazy".
 */
export function AttachmentImage({ att, size, className, first, lazy = true }: { att: Attachment; size: string; className: string; first?: boolean; lazy?: boolean }) {
  const meta = att.meta;
  const dir = att.url.slice(0, att.url.lastIndexOf('/') + 1);
  const sz = meta?.sizes?.[size];
  const src = sz ? dir + sz.file : att.url;
  const width = sz?.width ?? meta?.width;
  const height = sz?.height ?? meta?.height;
  const full = { w: meta?.width ?? 0, h: meta?.height ?? 0 };
  const ratio = width && height ? width / height : 0;
  const same = (w: number, h: number) => Math.abs(w / h - ratio) < 0.01;
  const cands: { f: string; w: number }[] = [];
  if (width) cands.push({ f: src, w: width });
  for (const x of Object.values(meta?.sizes ?? {})) if (x.width <= 2048 && same(x.width, x.height)) cands.push({ f: dir + x.file, w: x.width });
  if (full.w && full.w <= 2048 && same(full.w, full.h)) cands.push({ f: att.url, w: full.w });
  const uniq = cands.filter((c, i, a) => a.findIndex((d) => d.f === c.f) === i);
  const srcSet = uniq.length > 1 ? uniq.map((c) => `${c.f} ${c.w}w`).join(', ') : undefined;
  const style = full.w && full.h ? `width:100%;height:${Math.round((10000 * full.h) / full.w) / 100}%;max-width:${full.w}px;` : undefined;
  return (
    <img
      width={width}
      height={height}
      src={src}
      className={className}
      alt={att.alt}
      loading={first || !lazy ? undefined : 'lazy'}
      decoding="async"
      fetchPriority={first ? 'high' : undefined}
      srcSet={srcSet}
      sizes={srcSet && width ? `(max-width: ${width}px) 100vw, ${width}px` : undefined}
      style={style ? (Object.fromEntries(style.split(';').filter(Boolean).map((d) => d.split(':')).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v])) as React.CSSProperties) : undefined}
    />
  );
}

export function PostThumbnail({ post, singular, first, lazyAfter }: { post: Post; singular: boolean; first?: boolean; lazyAfter?: boolean }) {
  if (!post.featured || post.protected) return null;
  const att = index().attachments.get(post.featured);
  if (!att) return null;
  const img = (
    <AttachmentImage att={att} size="post-thumbnail" className="attachment-post-thumbnail size-post-thumbnail wp-post-image" first={first} lazy={!singular && !!lazyAfter} />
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
      {att.caption && <figcaption className="wp-caption-text" dangerouslySetInnerHTML={{ __html: att.caption }} />}
    </figure>
  );
}

export function PostedOn({ post }: { post: Post }) {
  return (
    <span className="posted-on">
      {'Published '}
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
          {'Categorized as '}
          {cats.sort(byName as never).map((t, i) => (
            <Fragment key={t?.id}>
              {i > 0 && ', '}
              <a href={url(t?.path ?? '/')} rel="category tag">
                {t?.name}
              </a>
            </Fragment>
          ))}{' '}
        </span>
      )}
      {tags.length > 0 && (
        <span className="tags-links">
          {'Tagged '}
          {tags.sort(byName as never).map((t, i) => (
            <Fragment key={t?.id}>
              {i > 0 && ', '}
              <a href={url(t?.path ?? '/')} rel="tag">
                {t?.name}
              </a>
            </Fragment>
          ))}
        </span>
      )}
    </div>
  );
}
