import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

const BASE = process.env.SITE_BASE ?? '/rewrite-anything';
const SITE = process.env.SITE_URL ?? 'https://farisbasha.github.io';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'rewrite-anything',
      description:
        'Rewrite any app or backend in a new framework, then prove it still looks and works the same, or see exactly what is different. Open source, runs in CI.',
      logo: { light: './src/assets/mark.svg', dark: './src/assets/mark-dark.svg', alt: 'rewrite-anything mark', replacesTitle: false },
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/farisbasha/rewrite-anything' }],
      editLink: { baseUrl: 'https://github.com/farisbasha/rewrite-anything/edit/main/site/' },
      customCss: ['@fontsource/jetbrains-mono/500.css', '@fontsource/bricolage-grotesque/700.css', '@fontsource/bricolage-grotesque/800.css', './src/styles/brand.css'],
      components: { PageTitle: './src/components/PageTitle.astro', Footer: './src/components/Footer.astro' },
      routeMiddleware: './src/routeData.ts',
      lastUpdated: false,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      head: [
        { tag: 'meta', attrs: { name: 'theme-color', content: '#FFD84A' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${BASE}/apple-touch-icon.png` } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ],
      sidebar: [
        { label: 'Start here', items: [{ slug: 'getting-started' }, { slug: 'roadmap' }] },
        {
          label: 'Concepts',
          items: [
            { slug: 'concepts' },
            { slug: 'concepts/boundary' },
            { slug: 'concepts/corpus' },
            { slug: 'concepts/noise-floor' },
            { slug: 'concepts/comparators' },
            { slug: 'concepts/waivers' },
          ],
        },
        {
          label: 'App mode',
          items: [{ slug: 'app-mode' }, { slug: 'app-mode/ios' }, { slug: 'app-mode/android' }, { slug: 'app-mode/web' }],
        },
        { label: 'API mode', items: [{ slug: 'api-mode' }] },
        { label: 'Trust', items: [{ slug: 'trust' }, { slug: 'boards' }] },
        {
          label: 'Packs',
          items: [{ slug: 'packs' }, { slug: 'packs/writing-a-pack' }, { slug: 'packs/style-guide' }],
        },
        { label: 'Agents', items: [{ slug: 'agents' }] },
        { label: 'Guides', items: [{ slug: 'guides/ci' }, { slug: 'guides/contributing' }] },
        {
          label: 'Reference',
          items: [{ slug: 'reference/cli' }, { slug: 'reference/report-schema' }, { slug: 'reference/pack-schema' }],
        },
      ],
    }),
  ],
});
