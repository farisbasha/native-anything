import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Btn, H2, Txt } from '../../src/html';
import { useTranslations } from '../../src/i18n';

// app/(browse)/[locale]/[...not_found]/page.tsx -> components/common/NotFound.tsx. global.css of the app is the only
// stylesheet that loads: a 500 px tall flex column that centres its content, and the green `.back-home-btn`.
export default function NotFound() {
  const t = useTranslations('Misc');
  const router = useRouter();
  return (
    <View style={s.container}>
      <View style={s.inner}>
        <H2 style={{ marginTop: 19.92 }}>{t('404')}</H2>
        <Txt style={{ marginTop: 19.92 }}>{t('404-desc')}</Txt>
        <Btn
          title={t('return-home')}
          style={s.home}
          textStyle={s.homeText}
          onPress={() => router.push('/')}
        />
      </View>
    </View>
  );
}
void Text;

const s = StyleSheet.create({
  container: { marginTop: 16, minHeight: 500, justifyContent: 'center', alignItems: 'center' },
  inner: { maxWidth: 368 },
  home: {
    marginTop: 16,
    height: 51,
    backgroundColor: '#5cb85c',
    borderColor: '#5cb85c',
    borderWidth: 1,
    borderRadius: 4.8,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  homeText: { fontSize: 20, lineHeight: 25, color: '#fff' },
});
