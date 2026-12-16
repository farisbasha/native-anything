import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import * as api from '../api';
import { useAuth } from '../auth';
import { Btn, ButtonLine, Field, Fieldset } from '../html';
import { useTranslations } from '../i18n';
import { ListErrors } from './ListErrors';

// components/user/SignForm.tsx. `signIn('credentials')` of next-auth/react becomes api.login (csrf + callback).
export function SignForm({ isRegister, callback }: { isRegister?: boolean; callback?: string }) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const { signIn } = useAuth();
  const [user, setUser] = useState({ username: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (v: Partial<typeof user>) => setUser((u) => ({ ...u, ...v }));

  const submit = async () => {
    setLoading(true);
    try {
      if (isRegister) await api.register(user);
      await signIn(user.email, user.password);
      router.replace((callback || '/') as never);
    } catch (e) {
      setErrors((e as api.ApiError).errors ?? ['Something went wrong']);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ marginTop: 16 }}>
      <ListErrors errors={errors} />
      {isRegister && (
        <Fieldset>
          <Field
            testID="input-username"
            placeholder={t('username')}
            value={user.username}
            editable={!loading}
            onChangeText={(username) => set({ username })}
          />
        </Fieldset>
      )}
      <Fieldset>
        <Field
          testID="input-email"
          placeholder={t('email')}
          value={user.email}
          editable={!loading}
          keyboardType="email-address"
          onChangeText={(email) => set({ email })}
        />
      </Fieldset>
      <Fieldset>
        <Field
          testID="input-password"
          placeholder={t('password')}
          value={user.password}
          editable={!loading}
          secureTextEntry
          onChangeText={(password) => set({ password })}
        />
      </Fieldset>
      <ButtonLine>
        <Btn
          testID="btn-submit"
          title={isRegister ? t('sign-up') : t('sign-in')}
          disabled={loading}
          onPress={submit}
        />
      </ButtonLine>
    </View>
  );
}
