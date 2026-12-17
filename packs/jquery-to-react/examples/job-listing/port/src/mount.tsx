import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/** Each page renders into its <body>, as the original's markup sits directly in <body>: no extra wrapper element. */
export const mount = (page: ReactNode) => createRoot(document.body).render(page);
