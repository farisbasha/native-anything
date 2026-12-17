// The page shell of every HTML answer: <html>, <head> (title, links, the site's CSS) and <body class>. The CSS is WordPress's and
// the theme's own, read at build time from the pinned files in public/ (never committed). GPL-2.0-or-later, see LICENSE.
import fs from 'node:fs';
import path from 'node:path';

import { ORIGIN, site } from '../lib/content';
import type { Head } from '../lib/head';
import { headOf } from '../lib/head';
import type { Route } from '../lib/route';
import { listOf } from '../lib/route';
import { Main } from './main';
import { SiteFooter, SiteHeader } from './theme';

const pub = (p: string) => path.join(process.cwd(), 'public', p);
const read = (p: string) => (fs.existsSync(pub(p)) ? fs.readFileSync(pub(p), 'utf8').trim() : '');

/** Block styles in the order WordPress prints them (the widgets' blocks first, then the content's): each is the block's own file. */
const BLOCKS = ['archives', 'categories', 'heading', 'latest-comments', 'latest-posts', 'search', 'group'];
function blockStyles(): { id: string; css: string }[] {
  const dir = pub('wp-includes/blocks');
  const all = fs.existsSync(dir) ? fs.readdirSync(dir).filter((b) => fs.existsSync(path.join(dir, b, 'style.min.css'))) : [];
  const order = [...BLOCKS, ...all.filter((b) => !BLOCKS.includes(b)).sort()];
  return order.filter((b) => all.includes(b)).map((b) => ({ id: `wp-block-${b}`, css: read(`wp-includes/blocks/${b}/style.min.css`) }));
}

function styles(r: Route): { id: string; css: string }[] {
  const st = (site() as unknown as { styles?: { global?: string; blocks?: { css: string }[]; handles?: Record<string, { inline?: string }> } }).styles;
  // WordPress adds a block's global rules when the block is on the page; they only match that block, so every page gets all of them
  const blockGlobal = (st?.blocks ?? []).map((b) => b.css).join('');
  const inline = (h: string) => st?.handles?.[h]?.inline ?? '';
  const out = [
    { id: 'wp-img-auto-sizes-contain', css: inline('wp-img-auto-sizes-contain') },
    { id: 'wp-emoji-styles', css: inline('wp-emoji-styles') },
    { id: 'wp-block-library', css: read('wp-includes/css/dist/block-library/common.min.css') },
    ...blockStyles(),
    { id: 'classic-theme-styles', css: read('wp-includes/css/classic-themes.min.css') },
    { id: 'global-styles', css: (st?.global ?? inline('global-styles')) + (blockGlobal ? `\n${blockGlobal}` : '') },
  ];
  // the layout rules WordPress generated for the blocks of the posts this page shows in full
  const shown = r.kind === 'single' ? [r.post] : r.kind === 'list' ? listOf(r.listing).filter((p) => p.format === 'aside' || p.format === 'status') : [];
  const supports = shown.map((p) => p.blockCss ?? '').filter(Boolean).join('');
  if (supports) out.push({ id: 'core-block-supports', css: supports });
  return out.filter((x) => x.css);
}

export function Document({ route, children }: { route: Route; children?: React.ReactNode }) {
  const h: Head = headOf(route, ORIGIN);
  const front = route.kind === 'list' && route.listing.kind === 'home' && route.paged === 1;
  return (
    <html lang="en-US">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{h.title}</title>
        <meta name="robots" content={route.kind === 'list' && route.listing.kind === 'search' ? 'noindex, follow, max-image-preview:large' : 'max-image-preview:large'} />
        {h.links.map((l) => (
          <link key={`${l.rel}${l.href}`} rel={l.rel} type={l.type} title={l.title} href={l.href} />
        ))}
        {styles(route).map((s) => (
          <style key={s.id} id={`${s.id}-inline-css`} dangerouslySetInnerHTML={{ __html: s.css }} />
        ))}
        <link rel="stylesheet" id="twenty-twenty-one-style-css" href={`${ORIGIN}/wp-content/themes/twentytwentyone/style.css?ver=2.9`} media="all" />
        <link rel="stylesheet" id="twenty-twenty-one-print-style-css" href={`${ORIGIN}/wp-content/themes/twentytwentyone/assets/css/print.css?ver=2.9`} media="print" />
        <script defer id="twenty-twenty-one-primary-navigation-script-js" src={`${ORIGIN}/wp-content/themes/twentytwentyone/assets/js/primary-navigation.js?ver=2.9`} />
      </head>
      <body className={h.bodyClass}>
        <div id="page" className="site">
          <a className="skip-link screen-reader-text" href="#content">
            Skip to content
          </a>
          <SiteHeader frontPage={front} current={route.kind === 'single' ? route.post : undefined} />
          <div id="content" className="site-content">
            <div id="primary" className="content-area">
              <main id="main" className="site-main">
                {children ?? <Main route={route} />}
              </main>
            </div>
          </div>
          <SiteFooter frontPage={front} currentTerm={route.kind === 'list' && route.listing.kind === 'term' ? route.listing.term.id : undefined} />
        </div>
        <script dangerouslySetInnerHTML={{ __html: "document.body.classList.remove('no-js');" }} />
        {/* the theme's submenu toggles call twentytwentyoneExpandSubMenu() from an onclick attribute, which React does not write */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.querySelectorAll('[data-onclick]').forEach(function(b){b.addEventListener('click',function(){twentytwentyoneExpandSubMenu(b);});});",
          }}
        />
        <script id="twenty-twenty-one-responsive-embeds-script-js" src={`${ORIGIN}/wp-content/themes/twentytwentyone/assets/js/responsive-embeds.js?ver=2.9`} />
      </body>
    </html>
  );
}
