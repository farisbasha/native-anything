'use client';

import { Alert, InputWithLabel } from '@/components/shared';
import { defaultHeaders } from '@/lib/common';
import { useFormik } from 'formik';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Button } from 'react-daisyui';
import type { ComponentStatus } from 'react-daisyui/dist/types';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import type { ApiResponse } from 'types';
import * as Yup from 'yup';

const VerifyAccount = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation('common');
  const [message, setMessage] = useState<{
    text: string | null;
    status: ComponentStatus | null;
  }>({
    text: null,
    status: null,
  });

  // `router.query` held the search parameters (pack rule nav.03)
  const error = searchParams?.get('error') as string;

  useEffect(() => {
    if (error) {
      setMessage({ text: error, status: 'error' });
    }
  }, [router, searchParams, error]);

  const formik = useFormik({
    initialValues: {
      email: '',
    },
    validationSchema: Yup.object().shape({
      email: Yup.string().required().email(),
    }),
    onSubmit: async (values) => {
      const response = await fetch('/api/auth/resend-email-token', {
        method: 'POST',
        headers: defaultHeaders,
        body: JSON.stringify(values),
      });

      const json = (await response.json()) as ApiResponse;

      if (!response.ok) {
        toast.error(json.error.message);
        return;
      }

      formik.resetForm();
      toast.success(t('verify-account-link-sent'));
      router.push('/auth/verify-email');
    },
  });

  return (
    <>
      {message.text && message.status && (
        <Alert status={message.status}>{t(message.text)}</Alert>
      )}
      <div className="rounded p-6 border">
        <form onSubmit={formik.handleSubmit}>
          <div className="space-y-2">
            <InputWithLabel
              type="email"
              label="Email"
              name="email"
              placeholder="Email"
              value={formik.values.email}
              error={formik.touched.email ? formik.errors.email : undefined}
              onChange={formik.handleChange}
            />
          </div>
          <div className="mt-4">
            <Button
              type="submit"
              color="primary"
              loading={formik.isSubmitting}
              active={formik.dirty}
              fullWidth
              size="md"
            >
              {t('resend-link')}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
};

export default VerifyAccount;
