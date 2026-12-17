import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

/** Each page renders into its <body>, as the original's markup sits directly in <body>: no extra wrapper element. */
export const mount = (page: ReactNode) => createRoot(document.body).render(page);

/**
 * For a page whose first render needs no data (sign-in, sign-up): the build writes that render into the page's HTML (prerender.tsx),
 * so the browser parses it with the page, as it parses the original's markup, and React attaches to it. Content that a script inserts
 * after load is drawn slightly differently by Chrome on Linux at a phone's scale (dom.20).
 */
export const hydrate = (page: ReactNode) => hydrateRoot(document.body, page);
