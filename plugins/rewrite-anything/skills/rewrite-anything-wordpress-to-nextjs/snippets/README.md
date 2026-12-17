# Snippets

- [wp-export.php](wp-export.php): the content export, run once against the live site with WP-CLI
  (`wp eval-file wp-export.php content.json`). It writes settings, posts and pages with their content as WordPress renders it (in
  full, cut at `<!--more-->`, and as the RSS feed shows it), terms, authors, comments, menus, widgets and attachments with alt text and
  sizes. Copy `wp-content/uploads` next to it. It reads only. MIT, our own code: it calls WordPress's public functions and copies
  nothing from WordPress or a theme.
