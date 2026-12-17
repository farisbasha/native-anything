# Licences of the proof material

- `theme-unit-test/` (scripts, flow, address list, normaliser): written for this pack, MIT, as below.
- WordPress 7.2.0 (GPL-2.0-or-later), MariaDB 11.8 (GPL-2.0), WP-CLI 3.0.1 (MIT): container images pulled at run time by digest
  (`theme-unit-test/pins.env`). Not copied.
- Twenty Twenty-One 2.9 (GPL-2.0-or-later, https://wordpress.org/themes/twentytwentyone/) and WordPress Importer 0.9.7
  (GPL-2.0-or-later): zips fetched from wordpress.org at run time, SHA-256 checked. Not copied. The port reads the theme's stylesheet at
  build time from that zip; it is not committed.
- Theme Unit Test data, https://github.com/WordPress/theme-test-data at commit b47acf980696897936265182cb684dca648476c7: the repository
  has no licence file, so the content and its 37 media files are fetched at run time and never committed (the rule for a corpus without
  a clear licence, docs/api-proofs.md). `theme-unit-test/urls.json` lists the site's addresses (slugs) and the answers the original gave,
  not the content.

MIT License. Copyright (c) 2026 rewrite-anything contributors.
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions: the above copyright notice and this permission notice
shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY
OF ANY KIND, EXPRESS OR IMPLIED.
