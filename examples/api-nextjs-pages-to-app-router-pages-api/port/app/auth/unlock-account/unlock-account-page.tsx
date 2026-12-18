'use client';

import { Button } from 'react-daisyui';
import { useState, useEffect } from 'react';
import type { ComponentStatus } from 'react-daisyui/dist/types';
import { useTranslation } from 'react-i18next';

import { Alert } from '@/components/shared';
import { defaultHeaders } from '@/lib/common';

interface UnlockAccountProps {
  // getServerSideProps sent `null` for both when the token was not found
  email: string | null;
  error: string;
  expiredToken: string | null;
  enableRequestNewToken: boolean;
}

interface Message {
  text: string | null;
  status: ComponentStatus | null;
}

const UnlockAccount = ({
  email,
  error,
  expiredToken,
  enableRequestNewToken,
}: UnlockAccountProps) => {
  const [loading, setLoading] = useState(false);
  const [displayResendLink, setDisplayResendLink] = useState(false);
  const [message, setMessage] = useState<Message>({ text: null, status: null });
  const { t } = useTranslation('common');

  useEffect(() => {
    if (error) {
      setMessage({ text: error, status: 'error' });
    }
  }, [error]);

  useEffect(() => {
    if (enableRequestNewToken) {
      setDisplayResendLink(true);
    }
  }, [enableRequestNewToken]);

  const requestNewLink = async () => {
    try {
      setLoading(true);

      const response = await fetch(`/api/auth/unlock-account`, {
        method: 'POST',
        headers: defaultHeaders,
        body: JSON.stringify({ email, expiredToken }),
      });

      if (!response.ok) {
        const json = await response.json();
        throw new Error(json.error.message);
      }

      setMessage({
        text: t('unlock-account-link-sent'),
        status: 'success',
      });
    } catch (error: any) {
      setMessage({ text: error.message, status: 'error' });
    } finally {
      setLoading(false);
      setDisplayResendLink(false);
    }
  };

  return (
    <div className="rounded p-6 border">
      {message.text && message.status && (
        <Alert status={message.status}>{message.text}</Alert>
      )}

      {displayResendLink && (
        <Button
          wide
          className="mt-4 btn btn-outline w-full"
          onClick={requestNewLink}
          loading={loading}
        >
          {t('request-new-link')}
        </Button>
      )}
    </div>
  );
};

export default UnlockAccount;
