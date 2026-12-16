import React from 'react';
import { View } from 'react-native';

import { A, H1 } from '../../src/html';
import { SignForm } from '../../src/components/SignForm';
import { useTranslations } from '../../src/i18n';

// app/(browse)/[locale]/register/page.tsx
export default function Register() {
  const t = useTranslations('Auth');
  return (
    <>
      <H1 style={{ marginTop: 21.44 }}>{t('sign-up')}</H1>
      <View style={{ marginTop: 21.44 }}>
        <A href="/login">{t('have-account')}</A>
      </View>
      <SignForm isRegister />
    </>
  );
}
