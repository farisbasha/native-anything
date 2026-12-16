import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import * as api from '../../src/api';
import { useAuth, useRequireAuth } from '../../src/auth';
import { ListErrors } from '../../src/components/ListErrors';
import { Btn, ButtonLine, Field, Fieldset, H1 } from '../../src/html';
import { useTranslations } from '../../src/i18n';
import type { CurrentUser } from '../../src/types';

// app/(browse)/[locale]/settings/page.tsx + SettingForm + SignOutButton. withAuth middleware = useRequireAuth.
export default function Settings() {
  const user = useRequireAuth('/settings');
  const t = useTranslations('Settings');
  if (!user) return null;
  return (
    <>
      <H1 style={{ marginTop: 21.44 }}>{t('your-settings')}</H1>
      <SettingForm user={user} />
    </>
  );
}

function SettingForm({ user }: { user: CurrentUser }) {
  const t = useTranslations('Settings');
  const router = useRouter();
  const { refresh, signOut } = useAuth();
  const [info, setInfo] = useState({
    id: user.id,
    image: user.image,
    username: user.username,
    bio: user.bio || '',
    email: user.email,
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (v: Partial<typeof info>) => setInfo((i) => ({ ...i, ...v }));
  const submit = async () => {
    setLoading(true);
    try {
      const data = await api.saveUser(info);
      await refresh();
      router.push({ pathname: '/profile/[username]', params: { username: `@${data.user.username}` } });
    } catch (e) {
      setErrors((e as api.ApiError).errors ?? ['Something went wrong']);
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={{ marginTop: 21.44 }}>
      <ListErrors errors={errors} />
      {/* <fieldset> around the form, <fieldset className="form-group"> around each field */}
      <Fieldset style={{ paddingTop: 5.6, paddingBottom: 10 }}>
        <Fieldset>
          <Field
            placeholder={t('image')}
            value={info.image}
            editable={!loading}
            onChangeText={(image) => set({ image })}
          />
        </Fieldset>
        <Fieldset>
          <Field
            placeholder={t('username')}
            value={info.username}
            editable={!loading}
            onChangeText={(username) => set({ username })}
          />
        </Fieldset>
        <Fieldset style={{ height: 151 }}>
          <Field
            multiline
            placeholder={t('bio')}
            value={info.bio}
            editable={!loading}
            onChangeText={(bio) => set({ bio })}
          />
        </Fieldset>
        <Fieldset>
          <Field
            placeholder={t('email')}
            value={info.email}
            editable={!loading}
            onChangeText={(email) => set({ email })}
          />
        </Fieldset>
        <Fieldset>
          <Field
            placeholder={t('password')}
            value={info.password}
            editable={!loading}
            secureTextEntry
            onChangeText={(password) => set({ password })}
          />
        </Fieldset>
        <ButtonLine>
          <Btn title={t('update-settings')} disabled={loading} onPress={submit} />
        </ButtonLine>
      </Fieldset>
      <View style={{ height: 22 }} />
      <ButtonLine>
        <Btn
          title={t('sign-out')}
          onPress={async () => {
            await signOut();
            router.replace('/');
          }}
        />
      </ButtonLine>
    </View>
  );
}
