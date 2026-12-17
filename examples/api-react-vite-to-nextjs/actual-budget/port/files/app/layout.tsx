// The root layout: the original's index.html (head, the #root element) as an App Router layout. The application itself runs only
// in the browser, as it did: ClientRoot loads the old entry (src/index.tsx) without server rendering, and every page of app/
// arrives as children, which FinancesApp renders where its route table was.
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { ClientRoot } from './client-root';
import './globals.css';

export const metadata: Metadata = { title: 'Actual' };

// The content security policy carries a fresh nonce per response (proxy.ts); Next.js can only put it on its inline scripts when
// the page is rendered per request. A page prerendered at build time has scripts without it, and the browser blocks them.
export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#5c3dbb',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="manifest" href="/site.webmanifest" crossOrigin="use-credentials" />
        <meta name="msapplication-TileColor" content="#5c3dbb" />
      </head>
      <body>
        <div id="root">
          <ClientRoot>{children}</ClientRoot>
        </div>
      </body>
    </html>
  );
}
