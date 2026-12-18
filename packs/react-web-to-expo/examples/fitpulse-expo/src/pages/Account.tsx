// Port of src/pages/Account.jsx: Settings, Profile and NotFound. At the phone width .grid.two is one column.
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Coffee, Monitor, Moon, RotateCcw, Sparkles, Sun, Trash2 } from 'lucide-react-native';
import { APP } from '../lib/config';
import { passwordStrength, useAuth } from '../lib/auth';
import { ACCENTS, font, mix, useTheme, useT, type ThemeName } from '../lib/theme';
import { useToast } from '../lib/toast';
import { clearAll } from '../lib/storage';
import { useReload } from '../lib/reload';
import { shortMonthYear } from '../lib/format';
import { Badge, Btn, Card, Gradient, Grid, H1, H3, Label, Muted, Page, PageHead, PLACEHOLDER, Progress } from '../components/ui';

const THEME_OPTS: { v: ThemeName; l: string; I: typeof Sun }[] = [
  { v: 'light', l: 'Light', I: Sun },
  { v: 'dark', l: 'Dark', I: Moon },
  { v: 'midnight', l: 'Midnight', I: Sparkles },
  { v: 'sepia', l: 'Sepia', I: Coffee },
  { v: 'system', l: 'System', I: Monitor },
];
const PREVIEW: Record<ThemeName, [string, string]> = {
  light: ['#f5f6fb', '#ffffff'],
  dark: ['#0f1117', '#1f2330'],
  midnight: ['#070b1d', '#152048'],
  sepia: ['#f4ecdf', '#fbf6ee'],
  system: ['', ''],
};

/** input[type=checkbox].switch: 42 x 24 pill (--border, or --accent when on), an 18 dp white knob at 3, moved 18 when on. */
function Switch({ label, on, onChange, children }: { label: string; on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: t.border }}>
      <Pressable accessible={false} onPress={() => onChange(!on)} style={{ flexShrink: 1 }}>
        {children}
      </Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)}>
        <View style={{ width: 42, height: 24, borderRadius: 999, backgroundColor: on ? t.accent : t.border }}>
          <View style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: 9, backgroundColor: '#ffffff', elevation: 2 }} />
        </View>
      </Pressable>
    </View>
  );
}

/** input[type=range] (0 to 24): a track and a thumb in --accent (accent-color). No pack rule: drawn by hand (PORT-LOG). */
function Range({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const t = useT();
  const [w, setW] = useState(0);
  const set = (x: number) => {
    if (w) onChange(Math.round(min + Math.max(0, Math.min(1, x / w)) * (max - min)));
  };
  const pct = (value - min) / (max - min);
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={String(value)}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => set(e.nativeEvent.locationX)}
      onResponderMove={(e) => set(e.nativeEvent.locationX)}
      style={{ height: 16, justifyContent: 'center', marginVertical: 2 }}
    >
      <View style={{ height: 4, borderRadius: 2, backgroundColor: t.border }}>
        <View style={{ height: 4, borderRadius: 2, width: `${pct * 100}%`, backgroundColor: t.accent }} />
      </View>
      <View style={{ position: 'absolute', left: Math.max(0, pct * w - 8), width: 16, height: 16, borderRadius: 8, backgroundColor: t.accent }} />
    </View>
  );
}

export function Settings() {
  const t = useT();
  const { prefs, set, reset } = useTheme();
  const toast = useToast();
  const reload = useReload();
  return (
    <Page>
      <PageHead>
        <View>
          <H1>Settings</H1>
          <Muted>Make {APP.name} look and feel the way you like.</Muted>
        </View>
        <Btn
          kind="soft"
          icon={RotateCcw}
          label="Reset"
          onPress={() => {
            reset();
            toast('Appearance reset');
          }}
        />
      </PageHead>
      <View style={{ gap: t.gap }}>
        <Card>
          <H3>Theme</H3>
          {/* .theme-grid: repeat(auto-fill, minmax(100px, 1fr)), gap 10 */}
          <Grid min={100} gap={10}>
            {THEME_OPTS.map(({ v, l, I }) => {
              const active = prefs.theme === v;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="button"
                  accessibilityLabel={l}
                  onPress={() => set({ theme: v })}
                  style={{ borderWidth: 2, borderColor: active ? t.accent : t.border, borderRadius: t.radius, backgroundColor: t.surface2, padding: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}
                >
                  {active ? <View pointerEvents="none" style={{ position: 'absolute', top: -6, left: -6, right: -6, bottom: -6, borderRadius: t.radius + 4, borderWidth: 4, borderColor: t.accentSoft }} /> : null}
                  {v === 'system' ? (
                    <View style={{ width: '100%', height: 46, borderRadius: 8, flexDirection: 'row', gap: 4, padding: 6, overflow: 'hidden' }}>
                      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '50%', backgroundColor: '#f5f6fb' }} />
                      <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '50%', backgroundColor: '#0f1117' }} />
                      {[0, 1, 2].map((k) => (
                        <View key={k} style={{ flex: 1, borderRadius: 4, backgroundColor: t.accentSoft }} />
                      ))}
                    </View>
                  ) : (
                    <View style={{ width: '100%', height: 46, borderRadius: 8, flexDirection: 'row', gap: 4, padding: 6, backgroundColor: PREVIEW[v][0] }}>
                      {[0, 1, 2].map((k) => (
                        <View key={k} style={{ flex: 1, borderRadius: 4, backgroundColor: PREVIEW[v][1] }} />
                      ))}
                    </View>
                  )}
                  <I size={16} color={t.text} />
                  <Text style={[font(13.6, 600), { color: t.text }]}>{l}</Text>
                </Pressable>
              );
            })}
          </Grid>
          <H3 style={{ marginTop: 18 }}>Accent colour</H3>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {Object.entries(ACCENTS).map(([k, c]) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel=""
                onPress={() => set({ accent: k })}
                style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: t.surface, backgroundColor: c }}
              >
                {/* box-shadow 0 0 0 1px --border, 3px --text when active: a ring outside the box */}
                <View pointerEvents="none" style={{ position: 'absolute', top: -3 - (prefs.accent === k ? 3 : 1), left: -3 - (prefs.accent === k ? 3 : 1), right: -3 - (prefs.accent === k ? 3 : 1), bottom: -3 - (prefs.accent === k ? 3 : 1), borderRadius: 30, borderWidth: prefs.accent === k ? 3 : 1, borderColor: prefs.accent === k ? t.text : t.border }} />
              </Pressable>
            ))}
          </View>
        </Card>
        <Card>
          <H3>Layout & motion</H3>
          {/* text.02: the label is an inline run in the card */}
          <Text style={[font(15), { color: t.text }]}>
            <Text style={[font(13.6, 600), { color: t.muted }]}>Corner radius: {prefs.radius}px</Text>
          </Text>
          <Range value={prefs.radius} min={0} max={24} onChange={(v) => set({ radius: v })} />
          <Switch label="Compact mode Tighter spacing, more on screen" on={prefs.compact} onChange={(v) => set({ compact: v })}>
            <Text style={[font(13.6, 600), { color: t.text }]}>Compact mode </Text>
            <Text style={[font(13.6 / 1.2), { color: t.muted }]}>Tighter spacing, more on screen</Text>
          </Switch>
          <Switch label="Reduce motion Turns off animations" on={prefs.reduceMotion} onChange={(v) => set({ reduceMotion: v })}>
            <Text style={[font(13.6, 600), { color: t.text }]}>Reduce motion </Text>
            <Text style={[font(13.6 / 1.2), { color: t.muted }]}>Turns off animations</Text>
          </Switch>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 16, flexWrap: 'wrap' }}>
            <Btn kind="primary" label="Primary" />
            <Btn kind="soft" label="Soft" />
            <Badge>Badge</Badge>
          </View>
        </Card>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', backgroundColor: t.surface, borderWidth: 1, borderColor: mix(t.bad, 35, t.border), borderRadius: t.radius, padding: t.pad }}>
        <View>
          <H3>Clear local data</H3>
          <Muted small>Removes everything {APP.name} stored in this browser (accounts, activity, preferences).</Muted>
        </View>
        <Btn
          kind="danger"
          icon={Trash2}
          label="Clear data"
          onPress={() =>
            Alert.alert('', 'Delete all local data for this app?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'OK',
                onPress: () => {
                  clearAll();
                  reload();
                  router.replace('/');
                },
              },
            ])
          }
        />
      </View>
    </Page>
  );
}

const AVATARS = ['😎', '🙂', '🦊', '🐼', '🦁', '🐯', '🚀', '🌟', '🎧', '🧑‍💻', '👩‍🎨', '🏄'];

function PlainInput({ value, onChange, placeholder, secure, multiline }: { value: string; onChange: (v: string) => void; placeholder?: string; secure?: boolean; multiline?: boolean }) {
  const t = useT();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={PLACEHOLDER}
      secureTextEntry={secure}
      multiline={multiline}
      numberOfLines={multiline ? 3 : undefined}
      textAlignVertical={multiline ? 'top' : undefined}
      accessibilityLabel={placeholder ?? ''}
      style={[font(15), { color: t.text, backgroundColor: t.surface2, borderWidth: 1, borderColor: t.border, borderRadius: t.radius * 0.7, paddingVertical: 10, paddingHorizontal: 12, minHeight: multiline ? 3 * 22.5 + 22 : undefined, includeFontPadding: false }]}
    />
  );
}

export function Profile({ stats = [] }: { stats?: { label: string; value: number }[] }) {
  const t = useT();
  const { user, updateProfile, changePassword } = useAuth();
  const toast = useToast();
  const u = user!;
  const [f, setF] = useState({ name: u.name, phone: u.phone || '', city: u.city || '', bio: u.bio || '' });
  const [pw, setPw] = useState({ old: '', nw: '' });
  const st = passwordStrength(pw.nw);
  const bar = [t.bad, t.bad, t.warn, '#eab308', t.good, t.good][st.score];
  const L = ({ children }: { children: string }) => <Label style={{ marginTop: 6 }}>{children}</Label>;
  return (
    <Page>
      {/* .profile-hero: linear-gradient(135deg, --accent-soft, transparent 70%) over --surface */}
      <View style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: t.radius, overflow: 'hidden' }}>
        <Gradient colors={[t.accentSoft, 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']} style={{ padding: t.pad, flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft, borderWidth: 2, borderColor: t.accent }}>
            <Text style={[font(44), { color: t.text }]}>{u.avatar}</Text>
          </View>
          <View style={{ flexShrink: 1 }}>
            <H1>{u.name}</H1>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[font(15), { color: t.muted }]}>{u.email} · </Text>
              <Badge>{u.role}</Badge>
              <Text style={[font(15), { color: t.muted }]}> · Joined {shortMonthYear(u.joined)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {AVATARS.map((a) => (
                <Pressable
                  key={a}
                  accessibilityRole="button"
                  accessibilityLabel={a}
                  onPress={() => updateProfile({ avatar: a })}
                  style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: u.avatar === a ? t.accent : t.border, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={[font(18, 400, 0), { color: t.text }]}>{a}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Gradient>
      </View>
      {stats.length > 0 ? (
        <Grid min={200} gap={t.gap} fit>
          {stats.map((s) => (
            <Card key={s.label} style={{ alignItems: 'center' }}>
              <Text style={[font(24, 700), { color: t.text, textAlign: 'center' }]}>{s.value}</Text>
              <Text style={[font(12.5), { color: t.muted, textAlign: 'center' }]}>{s.label}</Text>
            </Card>
          ))}
        </Grid>
      ) : null}
      <View style={{ gap: t.gap }}>
        <Card style={{ gap: 8 }}>
          <H3>Personal details</H3>
          <L>Name</L>
          <PlainInput value={f.name} onChange={(v) => setF({ ...f, name: v })} />
          <L>Phone</L>
          <PlainInput value={f.phone} onChange={(v) => setF({ ...f, phone: v })} placeholder="+91" />
          <L>City</L>
          <PlainInput value={f.city} onChange={(v) => setF({ ...f, city: v })} />
          <L>Bio</L>
          <PlainInput value={f.bio} onChange={(v) => setF({ ...f, bio: v })} multiline />
          <Btn
            kind="primary"
            block
            label="Save changes"
            onPress={() => {
              if (!f.name) return Alert.alert('Please fill out this field.');
              updateProfile(f);
              toast('Profile saved');
            }}
          />
        </Card>
        <Card style={{ gap: 8 }}>
          <H3>Change password</H3>
          <L>Current password</L>
          <PlainInput value={pw.old} onChange={(v) => setPw({ ...pw, old: v })} secure />
          <L>New password</L>
          <PlainInput value={pw.nw} onChange={(v) => setPw({ ...pw, nw: v })} secure />
          <View>
            <Progress value={st.pct} color={bar} />
            <Text style={[font(12.48), { color: t.muted }]}>{pw.nw ? st.label : ' '}</Text>
          </View>
          <Btn
            kind="primary"
            block
            label="Update password"
            onPress={async () => {
              if (!pw.old || !pw.nw) return Alert.alert('Please fill out this field.');
              try {
                await changePassword(pw.old, pw.nw);
                setPw({ old: '', nw: '' });
                toast('Password updated 🔒');
              } catch (ex) {
                toast((ex as Error).message, 'error');
              }
            }}
          />
        </Card>
      </View>
    </Page>
  );
}

export function NotFound() {
  const t = useT();
  return (
    <Page style={{ paddingTop: 80, alignItems: 'center' }}>
      <Text style={[font(72), { color: t.text, textAlign: 'center' }]}>🧭</Text>
      <H1 style={{ textAlign: 'center' }}>Page not found</H1>
      <Muted style={{ textAlign: 'center' }}>The page you're looking for wandered off.</Muted>
      <Btn link kind="primary" label="Go home" onPress={() => router.replace('/')} />
    </Page>
  );
}
