import path from 'node:path';

// A static export with Gatsby's address shape: every page is <path>/index.html and links end in a slash (Gatsby 5's
// default `trailingSlash: "always"`). The SCSS of the original is kept as it is; its `@use "src/assets/styles/..."` lines
// resolve from the project root, as `gatsby-plugin-sass` resolved them.
export default {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  sassOptions: { loadPaths: [path.resolve(import.meta.dirname)] },
  reactStrictMode: true,
  // the port is a folder inside a larger repository: its own folder is the root
  turbopack: { root: path.resolve(import.meta.dirname) },
  outputFileTracingRoot: path.resolve(import.meta.dirname),
};
