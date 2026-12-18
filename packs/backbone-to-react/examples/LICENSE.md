# Licences of the proof material

- The Backbone.js original (fetched at build time, not copied): https://github.com/ryan-roemer/backbone-testing, folder
  `notes-rest/app`, MIT, (c) 2013 Ryan Roemer (`LICENSE.txt`), pinned at commit b0a43817638dd94ae665d6e0bd78f329db07cd74. Its vendored
  Backbone 1.1.2, Underscore 1.6.0, jQuery 2.1.0, Bootstrap 3.1.1 (with the Glyphicons Halflings font it ships) keep their MIT
  licences; Showdown 0.3.1 keeps its BSD-style licence.
- Copied into the port, unchanged, from that commit (the original's own look, view.01):
  - `notes/port/public/css/app.css`: the application's stylesheet, MIT, (c) 2013 Ryan Roemer.
  - `notes/port/public/vendor/bootstrap/css/bootstrap.css`, `bootstrap-theme.css`: Bootstrap 3.1.1, MIT, (c) 2011-2014 Twitter, Inc.
    (notice kept at the top of each file).
  - `notes/port/public/vendor/bootstrap/fonts/glyphicons-halflings-regular.woff`: the Glyphicons Halflings font as Bootstrap 3.1.1
    ships it, under Bootstrap's MIT licence (Glyphicons Halflings are licensed to Bootstrap for that use).
- Showdown 0.3.1 in the port comes from npm at build time (`showdown@0.3.1`, BSD-style licence), not stored.
- `notes/mock-api/`: written for this pack; `fixtures.json` holds invented notes. MIT, like the repository.
