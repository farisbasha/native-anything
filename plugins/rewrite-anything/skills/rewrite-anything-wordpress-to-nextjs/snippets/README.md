# Snippets

- [wp-export.php](wp-export.php): the content export, run once against the live site with WP-CLI
  (`wp eval-file wp-export.php content.json`). It writes settings, posts and pages with their content as WordPress renders it (in
  full, cut at `<!--more-->`, and as the RSS feed shows it), terms, authors, comments, menus, widgets and attachments with alt text and
  sizes. Copy `wp-content/uploads` next to it. It reads only. MIT, our own code: it calls WordPress's public functions and copies
  nothing from WordPress or a theme.
  Then once per published post with `feeds <id>` (the post's feed text in a fresh process) and `feeds <id> after-blocks` (its text
  after a post with blocks, kept where it differs); see the comments in the script. Widgets come from the `widget_block` option: `wp
  widget list` does not show block widgets.
- [wp-content-from-pages.mjs](wp-content-from-pages.mjs): replaces each post's exported content by the content element of the page
  the site serves for it, the text a visitor sees (rule `export.01`).
