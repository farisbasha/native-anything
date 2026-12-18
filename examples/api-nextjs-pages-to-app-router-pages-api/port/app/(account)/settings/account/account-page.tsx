'use client';

import type { User } from '@prisma/client';

import { UpdateAccount } from '@/components/account';

interface AccountProps {
  user: Pick<User, 'id' | 'email' | 'name' | 'image'>;
  allowEmailChange: boolean;
}

const Account = ({ user, allowEmailChange }: AccountProps) => {
  return <UpdateAccount user={user} allowEmailChange={allowEmailChange} />;
};

export default Account;
