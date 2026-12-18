'use client';

import { LetterAvatar } from '@/components/shared';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// getServerSideProps sent only `clientID` and `name` of each connection (the original typed them as SAMLSSORecord)
interface IdPSelectionProps {
  connections: { clientID: string; name?: string }[];
}

export default function IdPSelection({ connections }: IdPSelectionProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // `router.asPath` = the pathname plus the query string (pack rule nav.05)
  const search = searchParams?.toString();
  const asPath = search ? `${pathname}?${search}` : pathname;

  const connectionSelected = (clientID: string) => {
    return router.push(`${asPath}&idp_hint=${clientID}`);
  };

  return (
    <>
      <div className="rounded p-6 border">
        <div className="flex flex-col gap-4">
          {connections.map((connection) => {
            return (
              <button
                type="button"
                className="w-full btn btn-outline justify-start"
                onClick={() => {
                  connectionSelected(connection.clientID);
                }}
                key={connection.clientID}
              >
                <div className="flex gap-2 text-left items-center">
                  {connection.name && <LetterAvatar name={connection.name} />}
                  <div>{connection.name}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
