'use client';

import type { SessionStrategy } from 'next-auth';

import { UpdatePassword } from '@/components/account';
import ManageSessions from '@/components/account/ManageSessions';

interface SecurityProps {
  sessionStrategy: SessionStrategy;
}

const Security = ({ sessionStrategy }: SecurityProps) => {
  return (
    <div className="flex gap-10 flex-col">
      <UpdatePassword />
      {sessionStrategy === 'database' && <ManageSessions />}
    </div>
  );
};

export default Security;
