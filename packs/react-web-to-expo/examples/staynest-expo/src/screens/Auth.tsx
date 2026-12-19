// pages/Auth.jsx of the original: Login and Register in the AuthShell. Below 960px the shell is one column (hero above the form),
// the hero padding is 36 24 and the floating cards are hidden (base.css @media max-width 960px).
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Eye, EyeOff, Mail, Lock, User, ArrowRight, Zap } from 'lucide-react-native';
import { APP, type IconType } from '../lib/config';
import { useAuth, passwordStrength } from '../state/auth';
import { useToast } from '../state/toast';
import { T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { useArea } from '../ui/area';
import { Btn, CheckRow, Field, Grad, IconBtn, Label, Progress } from '../ui/kit';
import { BAD, GOOD, WARN, alpha, mix } from '../ui/tokens';

function AuthShell({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  const t = useTheme();
  const area = useArea();
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ minHeight: area.h || undefined }} keyboardShouldPersistTaps="handled">
      {/* .auth-hero: linear-gradient(140deg, color-mix(accent 85%, #000), accent-2), white text, padding 36 24 (the blurred blobs are not drawn) */}
      <Grad deg={140} colors={[mix(t.accent, 0.85, '#000000'), t.accent2]} style={{ paddingVertical: 36, paddingHorizontal: 24, justifyContent: 'center' }}>
        <View style={{ maxWidth: 560 }}>
          {/* .brand.big: row, gap 10; logo 40 x 40, radius 12, white at .2 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.2)' }}>
              <T style={[size(22), { color: '#ffffff' }]}>{APP.logo}</T>
            </View>
            <T style={[size(22.4), font('700'), { color: '#ffffff', letterSpacing: -0.448 }]}>{APP.name}</T>
          </View>
          {/* h1: clamp(1.9rem, 3.2vw, 2.8rem) is 30.4 at 384 (layout.02), margin 24 0 12 */}
          <T accessibilityRole="header" style={[size(30.4, 1.2), font('700'), { color: '#ffffff', letterSpacing: -0.304, marginTop: 24, marginBottom: 12 }]}>
            {APP.tagline}
          </T>
          {/* p: 1.05rem, opacity .88; its 8 px bottom margin collapses into the list's 22 px top margin */}
          <T style={[size(16.8), { color: '#ffffff', opacity: 0.88 }]}>{APP.description}</T>
          {/* ul.hero-points: margin 22 0, grid gap 10; li: flex, gap 10, centred; the tick in a 22 dp circle at white .22 */}
          <View style={{ marginVertical: 22, gap: 10 }}>
            {APP.heroPoints.map((p) => (
              <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.22)' }}>
                  <T style={[size(12), { color: '#ffffff' }]}>✓</T>
                </View>
                <T style={{ color: '#ffffff', flexShrink: 1 }}>{p}</T>
              </View>
            ))}
          </View>
        </View>
      </Grad>
      {/* .auth-form-wrap: padding 32 20, the card centred; .auth-card: max-width 430, padding 32 */}
      <View style={{ flexGrow: 1, paddingVertical: 32, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            width: '100%',
            maxWidth: 430,
            padding: 32,
            backgroundColor: t.c.surface,
            borderWidth: 1,
            borderColor: t.c.border,
            borderRadius: t.radius,
            elevation: 1,
          }}
        >
          {/* .auth-card h2: 1.6rem, line-height 1.2 */}
          <T accessibilityRole="header" style={[size(25.6, 1.2), font('700'), { letterSpacing: -0.256, marginBottom: 6 }]}>
            {title}
          </T>
          <T style={{ color: t.c.muted, marginBottom: 8 }}>{subtitle}</T>
          {children}
        </View>
      </View>
    </ScrollView>
  );
}

/** .input-icon: the icon at left 12 over the field (padding-left 36), the eye button at right 4. */
function IconField({ icon: Icon, children, after }: { icon: IconType; children: ReactNode; after?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ justifyContent: 'center' }}>
      {children}
      <View pointerEvents="none" style={{ position: 'absolute', left: 12, top: 0, bottom: 0, justifyContent: 'center' }}>
        <Icon size={16} color={t.c.muted} />
      </View>
      {after ? <View style={{ position: 'absolute', right: 4, top: 0, bottom: 0, justifyContent: 'center' }}>{after}</View> : null}
    </View>
  );
}

function PasswordInput({ value, onChange, placeholder = 'Password' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <IconField icon={Lock} after={<IconBtn icon={show ? EyeOff : Eye} size={16} name="Toggle password" onPress={() => setShow((s) => !s)} />}>
      <Field value={value} onChangeText={onChange} placeholder={placeholder} secureTextEntry={!show} style={{ paddingLeft: 36 }} />
    </IconField>
  );
}

/** .form: a column with gap 8; every label has 6 more above it. */
const FormLabel = ({ text }: { text: string }) => <Label text={text} style={{ marginTop: 6 }} />;

/** .alert.error: padding 10 12, radius 10, .9rem, the bad colour on 12 % of it. */
function ErrorAlert({ text }: { text: string }) {
  return (
    <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: alpha(BAD, 0.12) }}>
      <T style={[size(14.4), { color: BAD }]}>{text}</T>
    </View>
  );
}

/** The browser's constraint validation of required fields (shown in its own bubble, form.09). */
function requiredOk(values: string[], email: string) {
  if (values.some((v) => !v)) {
    Alert.alert('Please fill out this field.');
    return false;
  }
  if (!/^[^@\s]+@[^@\s]+$/.test(email.trim())) {
    Alert.alert("Please include an '@' in the email address.");
    return false;
  }
  return true;
}

/** p.center with a link: "New here? Create an account" */
function SwitchLine({ text, link, to }: { text: string; link: string; to: '/login' | '/register' }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
      <T>{text} </T>
      <T accessibilityRole="link" accessibilityLabel={link} onPress={() => router.navigate(to)} style={{ color: t.accent }}>
        {link}
      </T>
    </View>
  );
}

export function Login() {
  const { login, from } = useAuth();
  const toast = useToast();
  const t = useTheme();
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(creds?: { email: string; password: string }) {
    if (!creds && !requiredOk([f.email, f.password], f.email)) return;
    setBusy(true);
    setErr('');
    try {
      const u = await login(creds?.email ?? f.email, creds?.password ?? f.password, f.remember);
      toast(`Welcome back, ${u.name.split(' ')[0]}! 👋`);
      const to = from.current || '/';
      from.current = null;
      router.replace(to as '/');
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle={`Log in to continue to ${APP.name}`}>
      <View style={{ gap: 8 }}>
        <FormLabel text="Email" />
        <IconField icon={Mail}>
          <Field value={f.email} onChangeText={(email) => setF({ ...f, email })} placeholder="you@example.com" keyboardType="email-address" style={{ paddingLeft: 36 }} />
        </IconField>
        <FormLabel text="Password" />
        <PasswordInput value={f.password} onChange={(password) => setF({ ...f, password })} />
        {/* .row.between */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <CheckRow checked={f.remember} onChange={(remember) => setF({ ...f, remember })} text="Remember me" />
          <T
            accessibilityRole="button"
            accessibilityLabel="Forgot password?"
            onPress={() => toast('Password reset is a demo — use the demo account or register.', 'info')}
            style={[size(13.6), { color: t.accent }]}
          >
            Forgot password?
          </T>
        </View>
        {err ? <ErrorAlert text={err} /> : null}
        <Btn label="Log in" kind="primary" block iconAfter={ArrowRight} disabled={busy} onPress={() => submit()} />
        <Btn label="Try the demo account" kind="soft" block icon={Zap} onPress={() => submit(APP.demo)} />
        <T style={[size(13.6), { color: t.c.muted, textAlign: 'center', marginBottom: 8 }]}>
          Demo: {APP.demo.email} / {APP.demo.password}
        </T>
        <SwitchLine text="New here?" link="Create an account" to="/register" />
      </View>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const t = useTheme();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', role: APP.roles?.[0]?.value || 'member', terms: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const st = passwordStrength(f.password);
  // .progress-bar.s0 to .s5
  const barColour = [BAD, BAD, WARN, '#eab308', GOOD, GOOD][st.score];

  async function submit() {
    setErr('');
    // `required`, `minLength` and `type="email"` are checked by the browser before submit, in its own bubble (not in the page):
    // a native alert here (form.09)
    if (!requiredOk([f.name, f.email, f.password, f.confirm], f.email) || f.name.trim().length < 2) return;
    if (f.password !== f.confirm) return setErr('Passwords do not match');
    if (!f.terms) return setErr('Please accept the terms to continue');
    setBusy(true);
    try {
      await register(f);
      toast('Account created — welcome aboard! 🎉');
      router.replace('/');
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute">
      <View style={{ gap: 8 }}>
        <FormLabel text="Full name" />
        <IconField icon={User}>
          <Field value={f.name} onChangeText={(name) => setF({ ...f, name })} placeholder="Your name" style={{ paddingLeft: 36 }} />
        </IconField>
        <FormLabel text="Email" />
        <IconField icon={Mail}>
          <Field value={f.email} onChangeText={(email) => setF({ ...f, email })} placeholder="you@example.com" keyboardType="email-address" style={{ paddingLeft: 36 }} />
        </IconField>
        <FormLabel text="I am a" />
        {/* .seg: padding 4, gap 4, the buttons share the row (flex 1), padding 8, radius .5 x radius */}
        <View style={{ flexDirection: 'row', backgroundColor: t.c.surface2, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius * 0.7, padding: 4, gap: 4 }}>
          {APP.roles.map((r) => {
            const on = f.role === r.value;
            return (
              <Pressable
                key={r.value}
                accessibilityRole="button"
                accessibilityLabel={r.label}
                onPress={() => setF({ ...f, role: r.value })}
                style={{ flex: 1, padding: 8, borderRadius: t.radius * 0.5, justifyContent: 'center', backgroundColor: on ? t.c.surface : 'transparent' }}
              >
                <T style={[font('600'), { textAlign: 'center', color: on ? t.accent : t.c.muted }]}>{r.label}</T>
              </Pressable>
            );
          })}
        </View>
        <FormLabel text="Password" />
        <PasswordInput value={f.password} onChange={(password) => setF({ ...f, password })} />
        {/* .strength: the bar, then the small text on a line of the body's 22.5 line height */}
        <View>
          <Progress value={st.pct} color={barColour} />
          <T style={[size(12.48), { lineHeight: 22.5, color: t.c.muted }]}>{f.password ? st.label : 'Use 8+ chars with upper, lower, number & symbol'}</T>
        </View>
        <FormLabel text="Confirm password" />
        <PasswordInput value={f.confirm} onChange={(confirm) => setF({ ...f, confirm })} placeholder="Repeat password" />
        <CheckRow checked={f.terms} onChange={(terms) => setF({ ...f, terms })} text="I agree to the Terms & Privacy Policy" />
        {err ? <ErrorAlert text={err} /> : null}
        <Btn label="Create account" kind="primary" block iconAfter={ArrowRight} disabled={busy} onPress={submit} />
        <SwitchLine text="Already have an account?" link="Log in" to="/login" />
      </View>
    </AuthShell>
  );
}
