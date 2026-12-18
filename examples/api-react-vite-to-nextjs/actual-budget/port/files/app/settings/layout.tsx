'use client';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

const SettingsLayoutRoute = dynamic(() => import('../../next/routes').then((m) => m.SettingsLayoutRoute), { ssr: false });

// "/settings" with child routes: <Settings> renders the child page through <Outlet>
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <SettingsLayoutRoute>{children}</SettingsLayoutRoute>;
}
