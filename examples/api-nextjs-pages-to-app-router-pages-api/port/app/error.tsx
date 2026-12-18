'use client';

import { AccountLayout } from '@/components/layouts';
import { WithoutRouteParams } from '@/components/shared/shell/shellParams';
import Custom500 from './error-page';

// pages/500.tsx was what the Pages Router rendered when a page threw; in the App Router that is the error
// boundary, with the same markup inside AccountLayout (its `getLayout`). There is no /500 route: Next.js 15 keeps that
// path for its own error page and `next build` fails on an app/500 route (pack rule layout.10).
export default function ErrorPage() {
  return (
    <WithoutRouteParams>
      <AccountLayout>
        <Custom500 />
      </AccountLayout>
    </WithoutRouteParams>
  );
}
