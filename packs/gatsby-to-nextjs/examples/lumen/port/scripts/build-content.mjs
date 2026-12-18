#!/usr/bin/env node
// The Gatsby data layer and build-time plugins of lumen, replaced by one script that runs before `next build`:
//   - gatsby-source-filesystem + gatsby-transformer-remark  -> every markdown file of content/, read in path order, with its
//     frontmatter and its HTML (scripts/markdown.mjs)
//   - onCreateNode (fields.slug, tagSlugs, categorySlug) and createPages (the route table with its pagination context)
//   - the GraphQL queries of the templates and hooks          -> plain filters and sorts over that list (src/lib/site.ts)
//   - gatsby-plugin-image (the avatar), gatsby-plugin-manifest, gatsby-plugin-feed, gatsby-plugin-sitemap -> files in public/
// Writes .data/site.json (read by the pages at build time) and public/ (copied into the export by Next.js).
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import RSS from 'rss';
import { simpleSitemapAndIndex } from 'sitemap';
import { fileNode, imageData, manifestIcons, publicURL } from './images.mjs';
import { markdownToHtml } from './markdown.mjs';

const root = path.resolve(import.meta.dirname, '..');
const contentDir = path.join(root, 'content');
const publicDir = path.join(root, 'public');
const dataDir = path.join(root, '.data');
fs.rmSync(publicDir, { recursive: true, force: true });
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(publicDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const config = JSON.parse(fs.readFileSync(path.join(contentDir, 'config.json'), 'utf8'));
const toKebabCase = (str = '') =>
  str
    .match(/[A-Z]{2,}(?=[A-Z][a-z]+[0-9]*|\b)|[A-Z]?[a-z]+[0-9]*|[A-Z]|[0-9]+/g)
    ?.map((w) => w.toLowerCase())
    .join('-') || '';
const concat = (...parts) => parts.join('');
// Gatsby 5 writes page paths with a trailing slash (trailingSlash: "always")
const slashed = (p) => (p.endsWith('/') ? p : `${p}/`);

// --- the markdown nodes, in the order gatsby-source-filesystem creates them (sorted paths; ties in date keep this order)
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
const nodes = [];
for (const file of walk(contentDir).filter((f) => /\.md$/.test(f))) {
  const { data: frontmatter, content } = matter(fs.readFileSync(file, 'utf8'));
  const relDir = path.relative(contentDir, path.dirname(file)).split(path.sep).join('/');
  // createFilePath: the file's path under the source folder, index.md stands for its folder
  const base = path.basename(file, '.md');
  const filePath = base === 'index' ? `/${relDir}/` : `/${relDir}/${base}/`;
  const fields = { slug: frontmatter.slug ? concat('/', relDir, '/', frontmatter.slug) : filePath };
  if (frontmatter.tags) fields.tagSlugs = frontmatter.tags.map((t) => concat('/tag', '/', toKebabCase(t), '/'));
  if (frontmatter.category) fields.categorySlug = concat('/category', '/', toKebabCase(frontmatter.category));
  // a frontmatter value that names a file next to the markdown is a File node: its publicURL is a copy under /static/
  if (typeof frontmatter.socialImage === 'string') {
    const img = path.join(path.dirname(file), frontmatter.socialImage);
    frontmatter.socialImage = fs.existsSync(img) ? { publicURL: publicURL(fileNode(img), publicDir) } : null;
  }
  const html = await markdownToHtml(content, path.dirname(file), publicDir);
  nodes.push({ id: path.relative(contentDir, file), html, fields, frontmatter });
}

// --- the GraphQL filters the templates use
const isPost = (n) => n.frontmatter.template === 'post' && n.frontmatter.draft !== true;
const byDateDesc = (a, b) => new Date(b.frontmatter.date) - new Date(a.frontmatter.date); // stable: ties keep node order
const posts = nodes.filter(isPost).sort(byDateDesc);
const group = (list, pick) => {
  const counts = new Map();
  for (const n of list) for (const v of [pick(n)].flat().filter((x) => x != null)) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].map(([fieldValue, totalCount]) => ({ fieldValue, totalCount })).sort((a, b) => (a.fieldValue < b.fieldValue ? -1 : 1));
};
const tags = group(posts, (n) => n.frontmatter.tags ?? []);
const categories = group(posts, (n) => n.frontmatter.category);

// --- createPages: the route table. `template` names the page component, `context` is the pageContext of the original
const routes = [];
const createPage = (p, template, context = {}) => routes.push({ path: slashed(p), template, context });
createPage('/404', 'not-found');
createPage('/tags', 'tags');
createPage('/categories', 'categories');
for (const n of nodes) {
  const p = n.frontmatter.slug || n.fields.slug;
  if (n.frontmatter.template === 'page') createPage(p, 'page', { slug: n.fields.slug });
  else if (n.frontmatter.template === 'post') createPage(p, 'post', { slug: n.fields.slug });
}
const limit = config.feedLimit ?? 1;
const pagePath = (base, page) => ['/' === base ? '' : base, 'page', page].join('/');
function paginate(base, template, total, groupName) {
  for (let page = 0; page < total; page += 1)
    createPage(page === 0 ? base : pagePath(base, page), template, {
      ...(groupName === undefined ? {} : { group: groupName }),
      limit,
      offset: page * limit,
      pagination: {
        currentPage: page,
        prevPagePath: page <= 1 ? base : pagePath(base, page - 1),
        nextPagePath: pagePath(base, page + 1),
        hasNextPage: page !== total - 1,
        hasPrevPage: page !== 0,
      },
    });
}
for (const c of categories) paginate(concat('/category', '/', toKebabCase(c.fieldValue)), 'category', Math.ceil(c.totalCount / limit), c.fieldValue);
for (const t of tags) paginate(concat('/tag', '/', toKebabCase(t.fieldValue)), 'tag', Math.ceil(t.totalCount / limit), t.fieldValue);
paginate('/', 'index', Math.ceil(posts.length / limit));

// --- gatsby-plugin-image: the avatar (StaticQuery over every image file, matched by `absolutePath.includes(photo)`)
const imageFiles = walk(contentDir).filter((f) => /\.(png|jpe?g|webp|tiff?)$/i.test(f));
const photoFile = imageFiles.find((f) => f.includes(config.author.photo));
const avatar = photoFile ? await imageData(fileNode(photoFile), ['auto', 'webp', 'avif'], publicDir) : null;

// --- gatsby-plugin-manifest
const icons = [48, 72, 96, 144, 192, 256, 384, 512].map((s) => ({ src: `icons/icon-${s}x${s}.png`, sizes: `${s}x${s}`, type: 'image/png' }));
const iconFile = path.join(contentDir, 'logo.png');
const iconDigest = fileNode(iconFile).digest;
await manifestIcons(iconFile, publicDir, [...icons, { src: 'favicon-32x32.png', sizes: '32x32', type: 'image/png' }]);
const manifest = {
  name: config.title,
  short_name: config.title,
  theme_color: 'hsl(31, 92%, 62%)',
  background_color: 'hsl(0, 0%, 100%)',
  display: 'standalone',
  start_url: '/',
  icons: icons.map((i) => ({ ...i, src: `${i.src}?v=${iconDigest}` })),
};
fs.writeFileSync(path.join(publicDir, 'manifest.webmanifest'), JSON.stringify(manifest));

// --- gatsby-plugin-feed: rss 1.2.2 with the options lumen passes (no site_url: the library's default channel link)
const feed = new RSS({ url: config.url, title: config.title, generator: 'GatsbyJS', output: '/rss.xml' });
for (const n of posts.slice(0, 1000))
  feed.item({
    // the feed's query selects only these four frontmatter fields
    title: n.frontmatter.title,
    slug: n.frontmatter.slug,
    date: n.frontmatter.date,
    description: n.frontmatter.description,
    url: config.url + (n.frontmatter.slug || n.fields.slug),
    guid: config.url + (n.frontmatter.slug || n.fields.slug),
    custom_elements: [{ 'content:encoded': n.html }],
  });
fs.writeFileSync(path.join(publicDir, 'rss.xml'), feed.xml());

// --- gatsby-plugin-sitemap: every page but the 404 pages, daily, priority 0.7
await simpleSitemapAndIndex({
  hostname: config.url,
  publicBasePath: '/',
  destinationDir: publicDir,
  sourceData: routes.filter((r) => !/^\/404\/?$/.test(r.path)).map((r) => ({ url: `${config.url}${r.path}`, changefreq: 'daily', priority: 0.7 })),
  limit: 45000,
  gzip: false,
});

fs.writeFileSync(
  path.join(dataDir, 'site.json'),
  JSON.stringify({ site: { ...config, feedLimit: limit }, nodes, posts: posts.map((n) => n.id), tags, categories, routes, avatar, iconDigest }),
);
console.log(`content: ${nodes.length} markdown files, ${routes.length} pages, ${tags.length} tags, ${categories.length} categories`);
