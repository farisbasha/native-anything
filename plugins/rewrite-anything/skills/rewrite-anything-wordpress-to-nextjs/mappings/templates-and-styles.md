---
when: phase=port|fix, mode=app
level: must
check: rwa web compare
evidence: examples/theme-unit-test/port/components/theme.tsx
---
# WordPress to Next.js: the theme's templates and styles

How a classic theme's PHP templates become React server components that draw the same page. Measured with Twenty Twenty-One 2.9
(`examples/theme-unit-test/port/`, GPL-2.0-or-later like the theme).

| id | WordPress | Next.js | Why |
|---|---|---|---|
| templates.01 | `<body <?php body_class(); ?>>` differs per page | a root layout that reads the address (`app/[[...slug]]/layout.tsx`) and writes `<html>`, `<head>` and `<body class>` | only a root layout writes `<body>`; the theme's CSS depends on body classes (`singular`, `hfeed`, `paged`) |
| templates.02 | the theme's markup | JSX that writes the same elements; content HTML through `dangerouslySetInnerHTML` on the real element | a wrapper `<span style="display:contents">` adds an element: sibling selectors and the structure check see it |
| templates.03 | `display_excerpt_or_full_post` (default `excerpt`) and `template-parts/excerpt/excerpt-<format>.php` | the same choice per post format (aside and status in full, a gallery's first gallery block, a chat's first two paragraphs) | the index and archives of this theme show excerpts, not full posts |
| templates.04 | the current page's menu item and its ancestors carry `current-menu-item`, `current-menu-ancestor`, `current_page_parent`...; the current item's link has `aria-current="page"` | port `_wp_menu_item_classes_by_context()` and the attribute | the theme styles the current item; a screen reader announces it |
| templates.05 | images: `wp_get_attachment_image()` with the theme's attribute filter | `style="width:100%;height:<h/w of the full image>%;max-width:<full width>px;"`, srcset (this size, then the registered sizes, then the full image) | the inline style sizes the image; a guessed style moves the page |
| templates.06 | loading optimisation per page: the first three images eager, the first large one `fetchpriority="high"`, the rest `loading="lazy"` | count images in page order and apply the same | a lazy image below the fold is not loaded when the page is captured |
| templates.07 | comments: `thread_comments_depth` (5 here) | replies deeper than the setting are shown flat after their parent, at the last depth | nesting them deeper changes the page and its classes |
| templates.08 | the head's inline styles: the block library and each block's `style.min.css`, the global stylesheet, the classic theme styles | the same files, read at build time from the pinned WordPress; every block's rules on every page | a block's rules only match that block, so including all of them changes nothing where the block is absent |
| templates.09 | `Published <time>`, `We found 9 results`: text and values in one text node | one string in JSX (`{'Published '}`, a template string), never `Published{' '}` or `found {n} results` | React writes `<!-- -->` between the parts; Chrome shapes each text node apart and letters move by a fraction of a pixel |
| templates.10 | the theme's `onclick="twentytwentyoneExpandSubMenu(this)"` on submenu toggles | a small inline script that binds the same function to the same buttons | React does not write string event attributes; without it the submenu does not open |
