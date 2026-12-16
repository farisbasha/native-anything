import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { A, H1 } from '../../src/html';
import { SignForm } from '../../src/components/SignForm';
import { useTranslations } from '../../src/i18n';

// app/(browse)/[locale]/login/page.tsx
export default function Login() {
  const t = useTranslations('Auth');
  const { callback } = useLocalSearchParams<{ callback?: string }>();
  return (
    <>
      <H1 style={{ marginTop: 21.44 }}>{t('sign-in')}</H1>
      <View style={{ marginTop: 21.44 }}>
        <A href="/register">{t('need-account')}</A>
      </View>
      <SignForm callback={callback} />
    </>
  );
}
