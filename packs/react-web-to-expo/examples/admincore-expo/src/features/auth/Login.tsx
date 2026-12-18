// Port of src/features/auth/Login.tsx at the phone width. Demo mode is the default deployment: the two demo accounts.
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { config, useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import type { Role } from '../../core/model';
import { Failure, Loading } from '../../components/shared';
import { BrandMark, Button, IconButton, useSurface } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { W, font } from '../../theme';

export function Login() {
  const {
    t,
    identity,
    ready,
    signIn,
    signInWithCredentials,
    providerMode,
    sessionError,
    sessionExpired,
    retrySession,
    locale,
    setLocale,
    resolvedTheme,
    setTheme,
  } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const router = useRouter();
  if (identity) return <Redirect href="/" />;
  const demo = providerMode === 'demo';
  const enter = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await operation();
      router.replace('/'); // routing.07: navigate('/', { replace: true })
    } catch (issue) {
      setError(issue);
    } finally {
      setPassword('');
      setBusy(false);
    }
  };
  const enterDemo = (role: Role) => void enter(() => signIn(role));
  // `.form-stack input`: min-height 40, 1px border, radius 8, surface, padding 8px 12px; the label is drawn above (form.01).
  const input = {
    minHeight: 40,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    backgroundColor: c.surface,
    color: c.text,
    paddingVertical: 8,
    paddingHorizontal: 12,
    ...font(13),
    fontWeight: W[600],
  } as const;
  return (
    // `.login-screen`: at least the screen high, a column; `.login-panel` takes the rest and centres the card (stack.09).
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      {/* `.login-topbar`: row, space-between, centred, gap 12, padding 14px 16px (phone), chrome, bottom border */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 16,
          backgroundColor: c.chrome,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        {/* `.hero-brand`: row, centred, gap 12, 16px, weight 700; the name is a text node of the flex box */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, flexShrink: 1 }}>
          <BrandMark />
          <Text style={{ ...font(16), fontWeight: W[700], color: c.text, flexShrink: 1 }}>{config.name}</Text>
        </View>
        {/* `.login-controls`: row, centred, gap 8 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <Button small label={locale === 'en' ? 'العربية' : 'English'} onPress={() => setLocale(locale === 'en' ? 'ar' : 'en')} />
          <IconButton
            label={t('toggleTheme')}
            icon={resolvedTheme === 'dark' ? 'sun' : 'moon'}
            onPress={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          />
        </View>
      </View>
      {/* `.login-panel`: flex 1, padding 24px 16px (phone), grid, place-items center */}
      <View style={{ flex: 1, paddingVertical: 24, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}>
        {/* `.login-form`: width min(100%, 440px), padding clamp(20px, 4vw, 34px) = 20 at 384 dp (layout.02) */}
        <View style={[surface, { width: '100%', maxWidth: 440, padding: 20 }]}>
          {/* `.login-form h1`: clamp(24px, 3vw, 30px) = 24, line-height 1.2, letter-spacing -0.035em, 700 */}
          <Text
            accessibilityRole="header"
            style={{ ...font(24, 1.2), letterSpacing: 24 * -0.035, fontWeight: W[700], color: c.text }}
          >
            {t(demo ? 'signIn' : 'accountSignIn')}
          </Text>
          {sessionError !== null ? (
            <Failure error={sessionError} retry={retrySession} />
          ) : !ready ? (
            <Loading />
          ) : (
            <>
              {/* `.login-form > p`: muted, margin 12px 0 24px. The 24 collapses with the first option's 12 (CSS margin collapsing). */}
              <Text style={{ ...font(14), color: c.muted, marginTop: 12, marginBottom: 24 }}>
                {t(demo ? 'signInDesc' : 'accountSignInDesc')}
              </Text>
              {sessionExpired && error === null && <Failure error={new Error('sessionExpired')} />}
              {error !== null && <Failure error={error} />}
              {demo ? (
                <>
                  {(['admin', 'viewer'] as const).map((role, index) => {
                    const name = `${t(role)} ${t(role === 'admin' ? 'adminDesc' : 'viewerDesc')}`;
                    return (
                      // `.account-option`: row, centred, gap 12, full width, 1px border, surface, radius 11, padding 16,
                      // margin 12px 0 (12 between two options after collapsing). The name joins the two blocks with a space.
                      <Pressable
                        key={role}
                        accessibilityRole="button"
                        accessibilityLabel={name}
                        accessibilityState={{ disabled: busy }}
                        disabled={busy}
                        onPress={() => enterDemo(role)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          borderWidth: 1,
                          borderColor: c.border,
                          backgroundColor: c.surface,
                          borderRadius: 11,
                          padding: 16,
                          marginTop: index === 0 ? 0 : 12,
                          opacity: busy ? 0.48 : 1,
                        }}
                      >
                        {/* `.account-icon`: 42 x 42, radius 10, accent-soft, accent-text, 21px */}
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 10,
                            backgroundColor: c.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Icon name={role === 'admin' ? 'shield' : 'eye'} size={21} color={c.accentText} hidden />
                        </View>
                        {/* span: grid, gap 4, flex 1; strong 14px, small 12px muted */}
                        <View style={{ gap: 4, flex: 1 }}>
                          <Text style={{ ...font(14), fontWeight: W[700], color: c.text }}>{t(role)}</Text>
                          <Text style={{ ...font(12), color: c.muted }}>
                            {t(role === 'admin' ? 'adminDesc' : 'viewerDesc')}
                          </Text>
                        </View>
                        <Icon name="arrowRight" size={14} color={c.muted} hidden />
                      </Pressable>
                    );
                  })}
                  {/* `.login-form .login-note`: 12px, margin 22px 0 0, muted */}
                  <Text style={{ ...font(12), color: c.muted, marginTop: 22 }}>
                    {t(config.publicDemo ? 'publicDemoNotice' : 'demoNotice')}
                  </Text>
                </>
              ) : (
                <View style={{ gap: 15 }}>
                  <View style={{ gap: 6 }}>
                    <Text style={{ ...font(13), fontWeight: W[600], color: c.text }}>{t('email')}</Text>
                    <TextInput
                      accessibilityLabel={t('email')}
                      autoComplete="username"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      maxLength={254}
                      value={email}
                      editable={!busy}
                      onChangeText={setEmail}
                      style={input}
                    />
                  </View>
                  <View style={{ gap: 6 }}>
                    <Text style={{ ...font(13), fontWeight: W[600], color: c.text }}>{t('password')}</Text>
                    <TextInput
                      accessibilityLabel={t('password')}
                      autoComplete="current-password"
                      secureTextEntry
                      value={password}
                      editable={!busy}
                      onChangeText={setPassword}
                      style={input}
                    />
                  </View>
                  <Button
                    variant="primary"
                    label={t(busy ? 'loading' : 'accountSignIn')}
                    disabled={busy}
                    onPress={() => void enter(() => signInWithCredentials({ email, password }))}
                  />
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
