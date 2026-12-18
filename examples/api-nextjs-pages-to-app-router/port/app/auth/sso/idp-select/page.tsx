import { redirect } from 'next/navigation';

import jackson from '@/lib/jackson';
import { AuthLayout } from '@/components/layouts';
import IdPSelection from './idp-select-page';

// pages/auth/sso/idp-select.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // `context.query` (this route has no dynamic segment, so it held only the search parameters; pack rule data.02)
  const query = await searchParams;

  const { apiController } = await jackson();

  const paramsToRelay = { ...query } as { [key: string]: string };

  const { authFlow, tenant, product, idp_hint } = query as {
    authFlow: 'sp-initiated';
    tenant?: string;
    product?: string;
    idp_hint?: string;
    entityId?: string;
  };

  if (!tenant || !product) {
    redirect('/auth/sso');
  }

  // The user has selected an IdP to continue with
  if (idp_hint) {
    const params = new URLSearchParams(paramsToRelay).toString();

    const destinations = {
      'sp-initiated': `/api/oauth/authorize?${params}`,
    };

    redirect(destinations[authFlow]);
  }

  // No IdP selected, fetch the list of IdPs
  const connections = await apiController.getConnections({
    tenant,
    product,
  });

  // Transform the connections into a format that we can use
  // Send only the clientID and name to the frontend
  const connectionsFormatted = connections.map((connection) => {
    const idpMetadata =
      'idpMetadata' in connection ? connection.idpMetadata : undefined;
    const oidcProvider =
      'oidcProvider' in connection ? connection.oidcProvider : undefined;

    const name =
      connection.name ||
      (idpMetadata
        ? idpMetadata.friendlyProviderName || idpMetadata.provider
        : oidcProvider?.friendlyProviderName || oidcProvider?.provider);

    return {
      clientID: connection.clientID,
      name,
    };
  });

  return (
    <AuthLayout heading="sso-login" description="desc-sso-login">
      <IdPSelection connections={connectionsFormatted} />
    </AuthLayout>
  );
}
