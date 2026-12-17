// The site keeps WordPress's addresses: every one ends with a slash, and an address without it answers a 301 that proxy.ts writes
// (Next's own trailing-slash redirect would answer 308). Pages are generated at build time; search and feeds are answered by the
// server. GPL-2.0-or-later, see LICENSE.
/** @type {import('next').NextConfig} */
export default {
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  // this folder is its own project (the repository around it has a lockfile too)
  turbopack: { root: import.meta.dirname },
  images: { unoptimized: true },
  // the content export is read at build time and by the server; it is not bundled
  outputFileTracingIncludes: { '/**': ['./content/**'] },
};
