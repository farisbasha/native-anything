// gatsby-browser + gatsby-ssr of lumen: the global styles (gatsby-browser imports main.scss), `lang="en"` on <html> and the
// theme script before the page (onRenderBody), and the plugins' head elements. wrapRootElement's state provider is not needed:
// the theme store is module state (src/hooks/use-theme.ts).
import type { ReactNode } from 'react';
import '@/assets/styles/main.scss';
import { ImageLoader } from '@/components/image-loader';
import { PluginHead, THEME_SCRIPT } from '@/components/plugin-head/plugin-head';
import { RouteAnnouncer } from '@/components/route-announcer/route-announcer';
import { themeAtomKey } from '@/constants/theme';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <PluginHead />
      </head>
      <body>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: lumen's onRenderBody theme script */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT(themeAtomKey) }} />
        {/* Gatsby's root and focus wrapper, and its route announcer next to them */}
        <div id="___gatsby">
          <div style={{ outline: 'none' }} tabIndex={-1} id="gatsby-focus-wrapper">
            {children}
          </div>
          <RouteAnnouncer />
        </div>
        <ImageLoader />
      </body>
    </html>
  );
}
