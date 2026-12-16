import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '../auth';
import { A, HIDDEN, Icon, Li, Txt, Ul } from '../html';
import { type Locale, locales, useLocale, useTranslations } from '../i18n';
import { Prose } from '../prose';
import { Avatar } from './Article';

// components/common/LocaleSelector.tsx: a <select> that swaps the first URL segment. Here a picker that sets the locale.
export function LocaleSelect() {
  const { locale, setLocale } = useLocale();
  const t = useTranslations('LocaleSelector');
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* A closed <select> is a control with no name in the web tree: its options are not text nodes. An empty,
          read-only TextInput is the same thing to the accessibility tree; the label is drawn over it. */}
      <View style={s.select}>
        <TextInput
          editable={false}
          caretHidden
          showSoftInputOnFocus={false}
          value=""
          onPressIn={() => setOpen(true)}
          style={StyleSheet.absoluteFill}
        />
        <Text {...HIDDEN} pointerEvents="none" style={s.selectText}>
          {t(locale)}
        </Text>
      </View>
      <Modal transparent visible={open} animationType="none" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
          <View style={s.menu}>
            {locales.map((l: Locale) => (
              <Pressable
                key={l}
                accessibilityRole="button"
                style={s.option}
                onPress={() => {
                  setLocale(l);
                  setOpen(false);
                }}
              >
                <Text style={s.selectText}>{t(l)}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

// components/header/Header.tsx. The last margin of the header (the list's 16 dp) belongs to the page's first block.
export function Header() {
  const t = useTranslations('Header');
  const { currentUser } = useAuth();
  return (
    <View>
      <A href="/">conduit</A>
      <Ul style={{ marginTop: 16 }}>
        <Li>
          <A href="/">{t('home')}</A>
        </Li>
        {currentUser ? (
          <>
            <Li>
              <A href="/editor">
                <View style={s.row}>
                  <Icon w={14} />
                  <Txt>{` ${t('new-post')}`}</Txt>
                </View>
              </A>
            </Li>
            <Li>
              <A href="/settings">
                <View style={s.row}>
                  <Icon w={14} />
                  <Txt>{` ${t('settings')}`}</Txt>
                </View>
              </A>
            </Li>
            <Li>
              <A href={{ pathname: '/profile/[username]', params: { username: `@${currentUser.username}` } }}>
                <View style={s.row}>
                  <Avatar username={currentUser.username} image={currentUser.image} />
                  <Txt>{currentUser.username}</Txt>
                </View>
              </A>
            </Li>
          </>
        ) : (
          <>
            <Li>
              <A href="/login">{t('sign-in')}</A>
            </Li>
            <Li>
              <A href="/register">{t('sign-up')}</A>
            </Li>
          </>
        )}
        <Li>
          <LocaleSelect />
        </Li>
      </Ul>
    </View>
  );
}

// components/footer/Footer.tsx: one sentence with two links inside it (see src/prose.tsx).
export function Footer() {
  const t = useTranslations('Footer');
  return (
    <Prose
      pieces={[
        { link: 'conduit', href: '/' },
        t('about'),
        { link: 'Thinkster', href: '/' },
        `.${t('licence')}`,
      ]}
    />
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  footer: { flexDirection: 'row', flexWrap: 'wrap' },
  select: {
    borderWidth: 2,
    borderColor: '#e0e0e0',
    backgroundColor: '#efefef',
    paddingHorizontal: 4,
    justifyContent: 'center',
    width: 66,
    height: 33,
  },
  selectText: { fontFamily: 'sans-serif', fontSize: 13.333, color: '#00000066' },
  backdrop: { flex: 1, backgroundColor: '#00000055', justifyContent: 'center', alignItems: 'center' },
  menu: { backgroundColor: '#fff', padding: 8 },
  option: { padding: 12 },
});
