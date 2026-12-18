import jackson from '@/lib/jackson';
import env from '@/lib/env';
import SPConfig from './saml-configuration-page';

// pages/well-known/saml-configuration.tsx: `getServerSideProps` became this server page; `getLayout` returned the page
// alone (no shell).
export const dynamic = 'force-dynamic';

export default async function Page() {
  const { spConfig } = await jackson();

  return (
    <SPConfig
      config={await spConfig.get()}
      jacksonEnv={{
        selfHosted: env.jackson.selfHosted,
        externalUrl: env.jackson.externalUrl || null,
      }}
    />
  );
}
