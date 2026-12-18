import type { ReactNode } from 'react';

import { AccountLayout } from '@/components/layouts';

// The default `getLayout` of pages/_app.tsx: every page without its own layout is in the account shell (pack rule layout.03).
export default function Layout({ children }: { children: ReactNode }) {
  return <AccountLayout>{children}</AccountLayout>;
}
