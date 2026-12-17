'use client';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

// The old entry starts the database worker and reads window and navigator when it loads: browser only.
const ActualRoot = dynamic(() => import('../src/index').then((m) => m.ActualRoot), { ssr: false });

export function ClientRoot({ children }: { children: ReactNode }) {
  return <ActualRoot>{children}</ActualRoot>;
}
