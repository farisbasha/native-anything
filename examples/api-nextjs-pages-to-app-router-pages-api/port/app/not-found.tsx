import { AccountLayout } from '@/components/layouts';
import { WithoutRouteParams } from '@/components/shared/shell/shellParams';
import Custom404 from './not-found-page';

// pages/404.tsx (pack rule layout.06): `getStaticProps` loaded only translations; its `getLayout` was AccountLayout.
export default function NotFound() {
  return (
    <WithoutRouteParams>
      <AccountLayout>
        <Custom404 />
      </AccountLayout>
    </WithoutRouteParams>
  );
}
