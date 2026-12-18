'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useParams } from 'next/navigation';

// pages/404.tsx and pages/500.tsx were static pages, so the shell they rendered saw an empty `router.query` even when
// a /teams/[slug]/* page answered 404 or 500. In the App Router, app/not-found.tsx and app/error.tsx render under the
// URL that failed, where useParams() still holds `slug`; they wrap the shell in <WithoutRouteParams> to keep the
// original's user navigation and "no current team".
const WithoutRouteParamsContext = createContext(false);

export const WithoutRouteParams = ({ children }: { children: ReactNode }) => (
  <WithoutRouteParamsContext.Provider value={true}>
    {children}
  </WithoutRouteParamsContext.Provider>
);

// `router.query.slug` of the shell components (pack rule nav.02)
export const useShellParams = (): { slug?: string } => {
  const params = useParams<{ slug?: string }>();
  const withoutRouteParams = useContext(WithoutRouteParamsContext);

  return withoutRouteParams ? {} : (params ?? {});
};
