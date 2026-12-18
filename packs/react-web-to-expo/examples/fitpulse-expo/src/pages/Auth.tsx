// Port of src/pages/Auth.jsx. At the phone width the .auth grid is one column (max-width: 960px): the hero on top
// (padding 36 24, no floating cards), then the form card (.auth-form-wrap padding 32 20, .auth-card padding 32).
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User, Zap } from 'lucide-react-native';
import { APP } from '../lib/config';
import { passwordStrength, useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { font, mix, useT } from '../lib/theme';
import { Btn, Card, Check, Field, Gradient, IconButton, Label, Progress } from '../components/ui';
import { KeyboardScroll } from '../components/KeyboardScroll';

function AuthShell({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  const t = useT();
  return (
    <KeyboardScroll style={{ flex: 1, backgroundColor: t.bg }} keyboardShouldPersistTaps="handled">
      {/* .auth-hero: linear-gradient(140deg, color-mix(--accent 85%, #000), --accent-2), white text. The three blurred
          blobs (filter: blur(50px)) are not drawn: no blur mapping in the pack (PORT-LOG). */}
      <Gradient angle={140} colors={[mix(t.accent, 85, '#000000'), t.accent2]} style={{ paddingVertical: 36, paddingHorizontal: 24 }}>
        <View style={{ maxWidth: 560 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.2)' }}>
              <Text style={[font(22), { color: '#ffffff' }]}>{APP.logo}</Text>
            </View>
            <Text style={[font(22.4, 700, 1.5, -0.02), { color: '#ffffff' }]}>{APP.name}</Text>
          </View>
          {/* h1: clamp(1.9rem, 3.2vw, 2.8rem) at 384 dp = 30.4 (layout.02), margin 24 0 12 */}
          <Text accessibilityRole="header" style={[font(30.4, 700, 1.2, -0.01), { color: '#ffffff', marginTop: 24, marginBottom: 12 }]}>
            {APP.tagline}
          </Text>
          <Text style={[font(16.8), { color: '#ffffff', opacity: 0.88, marginBottom: 8 }]}>{APP.description}</Text>
          <View style={{ marginVertical: 22, gap: 10 }}>
            {APP.heroPoints.map((p) => (
              <View key={p} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.22)' }}>
                  <Text style={[font(12), { color: '#ffffff' }]}>✓</Text>
                </View>
                <Text style={[font(15), { color: '#ffffff', flexShrink: 1 }]}>{p}</Text>
              </View>
            ))}
          </View>
        </View>
      </Gradient>
      <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 20 }}>
        <Card pad={32} style={{ width: '100%', maxWidth: 430 }}>
          <Text accessibilityRole="header" style={[font(25.6, 700, 1.2, -0.01), { color: t.text, marginBottom: 6 }]}>
            {title}
          </Text>
          <Text style={[font(15), { color: t.muted, marginBottom: 8 }]}>{subtitle}</Text>
          {children}
        </Card>
      </View>
    </KeyboardScroll>
  );
}

function PasswordInput({ value, onChange, placeholder = 'Password' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const t = useT();
  const [show, setShow] = useState(false);
  return (
    <Field
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      icon={Lock}
      secure={!show}
      trailing={
        <IconButton label="Toggle password" onPress={() => setShow((s) => !s)}>
          {show ? <EyeOff size={16} color={t.text} /> : <Eye size={16} color={t.text} />}
        </IconButton>
      }
    />
  );
}

/** .form: a column, gap 8; .form label: margin-top 6. */
function Form({ children }: { children: ReactNode }) {
  return <View style={{ gap: 8 }}>{children}</View>;
}
const FormLabel = ({ children }: { children: string }) => <Label style={{ marginTop: 6 }}>{children}</Label>;

/** .alert.error: padding 10 12, radius 10, .9rem, --bad on color-mix(--bad 12%, transparent). */
function ErrorAlert({ children }: { children: string }) {
  const t = useT();
  return (
    <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: mix(t.bad, 12, 'transparent') }}>
      <Text style={[font(14.4), { color: t.bad }]}>{children}</Text>
    </View>
  );
}

/** p.center with a text and a link: the link is a control of its own (text.05), the text before it a Text. */
function CenterLink({ text, link, href }: { text: string; link: string; href: '/register' | '/login' }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
      <Text style={[font(15), { color: t.text }]}>{text} </Text>
      <Pressable accessibilityRole="link" accessibilityLabel={link} onPress={() => router.navigate(href)}>
        <Text style={[font(15), { color: t.accent }]}>{link}</Text>
      </Pressable>
    </View>
  );
}

/**
 * form.09: the browser checks `required`, `minLength` and `type="email"` before onSubmit and shows its own bubble, which
 * is not in the page. The port checks the same constraints in the same order and shows the bubble's text with Alert.
 */
function constraint(fields: { value: string; email?: boolean; minLength?: number }[]): string | null {
  for (const f of fields) {
    if (!f.value) return 'Please fill out this field.';
    if (f.minLength && f.value.length < f.minLength)
      return `Please lengthen this text to ${f.minLength} characters or more (you are currently using ${f.value.length} character${f.value.length === 1 ? '' : 's'}).`;
    if (f.email && !/^[^@\s]+@[^@\s]+$/.test(f.value)) return `Please include an '@' in the email address. '${f.value}' is missing an '@'.`;
  }
  return null;
}

export function Login({ inline }: { inline?: boolean }) {
  const t = useT();
  const { login } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(creds?: { email: string; password: string }) {
    if (!creds) {
      const bad = constraint([{ value: f.email, email: true }, { value: f.password }]);
      if (bad) return Alert.alert(bad);
    }
    setBusy(true);
    setErr('');
    try {
      const u = await login(creds?.email ?? f.email, creds?.password ?? f.password, f.remember);
      toast(`Welcome back, ${u.name.split(' ')[0]}! 👋`);
      // The web navigates to `state.from || '/'`. Inline (the protected route itself) the screen is already there; on
      // /login the route redirects once the user is set (app/login.tsx), as the web's `user ? <Navigate to="/">` does.
      void inline;
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle={`Log in to continue to ${APP.name}`}>
      <Form>
        <FormLabel>Email</FormLabel>
        <Field value={f.email} onChangeText={(v) => setF({ ...f, email: v })} placeholder="you@example.com" icon={Mail} keyboardType="email-address" />
        <FormLabel>Password</FormLabel>
        <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <Check label="Remember me" checked={f.remember} onChange={(v) => setF({ ...f, remember: v })} />
          <Pressable accessibilityRole="button" accessibilityLabel="Forgot password?" onPress={() => toast('Password reset is a demo — use the demo account or register.', 'info')}>
            <Text style={[font(13.6), { color: t.accent }]}>Forgot password?</Text>
          </Pressable>
        </View>
        {err ? <ErrorAlert>{err}</ErrorAlert> : null}
        <Btn kind="primary" block label="Log in" disabled={busy} onPress={() => submit()}>
          {busy ? (
            <ActivityIndicator size={18} color="#ffffff" />
          ) : (
            <>
              <Text style={[font(15, 600), { color: '#ffffff' }]}>Log in</Text>
              <ArrowRight size={16} color="#ffffff" />
            </>
          )}
        </Btn>
        <Btn kind="soft" block icon={Zap} label="Try the demo account" onPress={() => submit(APP.demo)} />
        <Text style={[font(13.6), { color: t.muted, textAlign: 'center', marginBottom: 8 }]}>
          Demo: {APP.demo.email} / {APP.demo.password}
        </Text>
        <CenterLink text="New here?" link="Create an account" href="/register" />
      </Form>
    </AuthShell>
  );
}

const BAR = (t: ReturnType<typeof useT>, score: number) => [t.bad, t.bad, t.warn, '#eab308', t.good, t.good][score];

export function Register() {
  const t = useT();
  const { register } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', role: APP.roles?.[0]?.value || 'member', terms: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const st = passwordStrength(f.password);

  async function submit() {
    const bad = constraint([{ value: f.name, minLength: 2 }, { value: f.email, email: true }, { value: f.password }, { value: f.confirm }]);
    if (bad) return Alert.alert(bad);
    setErr('');
    if (f.password !== f.confirm) return setErr('Passwords do not match');
    if (!f.terms) return setErr('Please accept the terms to continue');
    setBusy(true);
    try {
      await register(f);
      toast('Account created — welcome aboard! 🎉');
      // app/register.tsx redirects to "/" once the user is set (the web's nav('/', { replace: true }) and its route guard)
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute">
      <Form>
        <FormLabel>Full name</FormLabel>
        <Field value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Your name" icon={User} />
        <FormLabel>Email</FormLabel>
        <Field value={f.email} onChangeText={(v) => setF({ ...f, email: v })} placeholder="you@example.com" icon={Mail} keyboardType="email-address" />
        <FormLabel>Password</FormLabel>
        <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        <View>
          <Progress value={st.pct} color={BAR(t, st.score)} />
          <Text style={[font(12.48), { color: t.muted }]}>{f.password ? st.label : 'Use 8+ chars with upper, lower, number & symbol'}</Text>
        </View>
        <FormLabel>Confirm password</FormLabel>
        <PasswordInput value={f.confirm} onChange={(v) => setF({ ...f, confirm: v })} placeholder="Repeat password" />
        <Check label="I agree to the Terms & Privacy Policy" checked={f.terms} onChange={(v) => setF({ ...f, terms: v })} />
        {err ? <ErrorAlert>{err}</ErrorAlert> : null}
        <Btn kind="primary" block label="Create account" disabled={busy} onPress={submit}>
          {busy ? (
            <ActivityIndicator size={18} color="#ffffff" />
          ) : (
            <>
              <Text style={[font(15, 600), { color: '#ffffff' }]}>Create account</Text>
              <ArrowRight size={16} color="#ffffff" />
            </>
          )}
        </Btn>
        <CenterLink text="Already have an account?" link="Log in" href="/login" />
      </Form>
    </AuthShell>
  );
}
