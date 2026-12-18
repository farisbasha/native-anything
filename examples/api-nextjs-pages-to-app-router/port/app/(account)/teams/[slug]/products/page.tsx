import Products from './products-page';

// pages/teams/[slug]/products.tsx: `getServerSideProps` (translations only, run per request); default layout.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <Products />;
}
