'use client';

import MagicLink from '@/components/auth/MagicLink';

const Login = ({ csrfToken }: { csrfToken: string | undefined }) => {
  return <MagicLink csrfToken={csrfToken} />;
};

export default Login;
