'use client';

// What pages/_app.tsx wrapped every page in, as one client component (pack rule layout.02): the NextAuth session,
// the translations (appWithTranslation), the toaster, the BoxyHQ UI theme, Mixpanel and the colour theme.
import { useEffect, useState, type ReactNode } from 'react';
import { SessionProvider } from 'next-auth/react';
import { I18nextProvider } from 'react-i18next';
import { Toaster } from 'react-hot-toast';
import colors from 'tailwindcss/colors';
import mixpanel from 'mixpanel-browser';
import { Themer } from '@boxyhq/react-ui/shared';

import env from '@/lib/env';
import { createI18n } from '@/lib/i18n';
import { Theme, applyTheme } from '@/lib/theme';

export default function Providers({ children }: { children: ReactNode }) {
  const [i18n] = useState(createI18n);

  // Add mixpanel
  useEffect(() => {
    if (env.mixpanel.token) {
      mixpanel.init(env.mixpanel.token, {
        debug: true,
        ignore_dnt: true,
        track_pageview: true,
      });
    }

    if (env.darkModeEnabled) {
      applyTheme(localStorage.getItem('theme') as Theme);
    }
  }, []);

  return (
    <I18nextProvider i18n={i18n} defaultNS="common">
      <SessionProvider>
        <Toaster toastOptions={{ duration: 4000 }} />
        <Themer
          overrideTheme={{
            '--primary-color': colors.blue['500'],
            '--primary-hover': colors.blue['600'],
            '--primary-color-50': colors.blue['50'],
            '--primary-color-100': colors.blue['100'],
            '--primary-color-200': colors.blue['200'],
            '--primary-color-300': colors.blue['300'],
            '--primary-color-500': colors.blue['500'],
            '--primary-color-600': colors.blue['600'],
            '--primary-color-700': colors.blue['700'],
            '--primary-color-800': colors.blue['800'],
            '--primary-color-900': colors.blue['900'],
            '--primary-color-950': colors.blue['950'],
          }}
        >
          {children}
        </Themer>
      </SessionProvider>
    </I18nextProvider>
  );
}
