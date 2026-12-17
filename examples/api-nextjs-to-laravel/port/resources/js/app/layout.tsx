import { usePage } from '@inertiajs/react';
import { SWRConfig } from 'swr';

// The original's root layout (app/layout.tsx). Its <html> and <body> (classes, font) are in resources/views/app.blade.php;
// what stays here is the SWR fallback: the user and team the server read for this request, so the first paint has them.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, team } = usePage<{ user: unknown; team: unknown }>().props;
  return (
    <SWRConfig
      value={{
        fallback: {
          '/api/user': user,
          '/api/team': team
        }
      }}
    >
      {children}
    </SWRConfig>
  );
}
