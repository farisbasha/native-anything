// pages/_document.tsx and pages/_app.tsx in one root layout (pack rules layout.01, layout.02, layout.04, layout.05).
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '@boxyhq/react-ui/dist/react-ui.css';
import '../styles/globals.css';

import app from '@/lib/app';
import Providers from './providers';

export const metadata: Metadata = {
  title: app.name,
  icons: { icon: 'https://boxyhq.com/img/favicon.ico' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full" data-theme="boxyhq">
      <body className="h-full">
        {/* The Pages Router mounted the page in <div id="__next">; styles/globals.css gives it h-full (pack rule layout.09). */}
        <div id="__next">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
