// pages/Account.jsx of the original: Settings, Profile and NotFound.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Sun, Moon, Monitor, Sparkles, Coffee, RotateCcw, Trash2 } from 'lucide-react-native';
import { APP, type IconType } from '../lib/config';
import { clearAll } from '../lib/storage';
import { monthYear } from '../lib/format';
import { useAuth, passwordStrength } from '../state/auth';
import { useToast } from '../state/toast';
import { Page } from './Layout';
import { Badge, Btn, Card, Field, H1, H3, Label, Muted, PageHead, Progress, Range, Switch } from '../ui/kit';
import { S, T, font, size } from '../ui/text';
import { useTheme, type ThemeName } from '../ui/theme';
import { ACCENTS, BAD, GOOD, WARN, mix } from '../ui/tokens';

const THEME_OPTS: { v: ThemeName; l: string; I: IconType; bg: string; span: string | null }[] = [
  // .t-<theme> .theme-preview and its spans
  { v: 'light', l: 'Light', I: Sun, bg: '#f5f6fb', span: '#fff' },
  { v: 'dark', l: 'Dark', I: Moon, bg: '#0f1117', span: '#1f2330' },
  { v: 'midnight', l: 'Midnight', I: Sparkles, bg: '#070b1d', span: '#152048' },
  { v: 'sepia', l: 'Sepia', I: Coffee, bg: '#f4ecdf', span: '#fbf6ee' },
  { v: 'system', l: 'System', I: Monitor, bg: '', span: null },
];

/** label.switch-row: a flex row, space-between, gap 12, padding 12 0, a dashed bottom border; the span is .85rem 600 in the text
 * colour with its small (block, 400, muted, smaller) below. The checkbox's name is the label's text. */
function SwitchRow({ title, sub, checked, onChange }: { title: string; sub: string; checked: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: t.c.border }}>
      <View style={{ flexShrink: 1 }} onTouchEnd={() => onChange(!checked)}>
        <T style={[size(13.6), font('600')]}>{title}</T>
        <T style={[size(11.33), { color: t.c.muted }]}>{sub}</T>
      </View>
      <Switch checked={checked} onChange={onChange} name={`${title} ${sub}`} />
    </View>
  );
}

export function Settings() {
  const t = useTheme();
  const { prefs, set, reset } = t;
  const { logout } = useAuth();
  const toast = useToast();
  // the theme grid: auto-fill minmax(100px, 1fr), gap 10, in the card's 306: two columns of (306 - 10) / 2
  const tileW = (306 - 10) / 2;
  return (
    <Page>
      <PageHead title="Settings" sub={`Make ${APP.name} look and feel the way you like.`}>
        <Btn
          label="Reset"
          kind="soft"
          icon={RotateCcw}
          onPress={() => {
            reset();
            toast('Appearance reset');
          }}
        />
      </PageHead>
      {/* .grid.two: one column at this width */}
      <View style={{ gap: t.gap }}>
        <Card>
          <H3>Theme</H3>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {THEME_OPTS.map(({ v, l, I, bg, span }) => {
              const on = prefs.theme === v;
              return (
                // .theme-tile: a button; border 2, radius var(--radius), surface-2, padding 8, .85rem 600, a wrapping row, gap 6
                <Pressable
                  key={v}
                  accessibilityRole="button"
                  accessibilityLabel={l}
                  onPress={() => set({ theme: v })}
                  style={[
                    { width: tileW, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 8, borderWidth: 2, borderColor: t.c.border, borderRadius: t.radius, backgroundColor: t.c.surface2 },
                    on ? { borderColor: t.accent, boxShadow: `0 0 0 4px ${t.accentSoft}` } : null,
                  ]}
                >
                  {/* .theme-preview: 100% x 46, radius 8, row, gap 4, padding 6; System's is half light, half dark (90deg, hard stop at 50%) */}
                  <View style={{ width: '100%', height: 46, borderRadius: 8, flexDirection: 'row', gap: 4, padding: 6, backgroundColor: bg || undefined, overflow: 'hidden' }}>
                    {span === null ? (
                      <>
                        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#f5f6fb' }} />
                        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#0f1117' }} />
                      </>
                    ) : null}
                    {[0, 1, 2].map((i) => (
                      <View key={i} style={{ flex: 1, borderRadius: 4, backgroundColor: span ?? t.accentSoft }} />
                    ))}
                  </View>
                  <I size={16} color={t.c.text} />
                  <T style={[size(13.6), font('600')]}>{l}</T>
                </Pressable>
              );
            })}
          </View>
          <H3 style={{ marginTop: 18 }}>Accent colour</H3>
          {/* .swatches: a wrapping row, gap 10; .swatch 36 round, a 3 dp surface border, a 1 dp border ring (3 dp text ring when active) */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {Object.entries(ACCENTS).map(([k, c]) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                onPress={() => set({ accent: k })}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  borderWidth: 3,
                  borderColor: t.c.surface,
                  backgroundColor: c,
                  boxShadow: `0 0 0 ${prefs.accent === k ? 3 : 1}px ${prefs.accent === k ? t.c.text : t.c.border}`,
                }}
              />
            ))}
          </View>
        </Card>
        <Card>
          <H3>Layout & motion</H3>
          {/* the label and the range are inline in the card: the label on a line of the card's 22.5 strut */}
          <Label text={`Corner radius: ${prefs.radius}px`} style={{ lineHeight: 22.5 }} />
          <Range value={prefs.radius} min={0} max={24} step={1} onChange={(v) => set({ radius: v })} />
          <SwitchRow title="Compact mode" sub="Tighter spacing, more on screen" checked={prefs.compact} onChange={(v) => set({ compact: v })} />
          <SwitchRow title="Reduce motion" sub="Turns off animations" checked={prefs.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
          {/* .preview-box: a wrapping row, gap 10, centred, margin-top 16 */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 16 }}>
            <Btn label="Primary" kind="primary" row />
            <Btn label="Soft" kind="soft" row />
            <Badge text="Badge" />
          </View>
        </Card>
      </View>
      {/* .card.danger-zone: a wrapping row, space-between, centred, gap 16, border mixed with the bad colour at 35% */}
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, borderColor: mix(BAD, 0.35, t.c.border) }}>
        <View style={{ flexShrink: 1 }}>
          <H3>Clear local data</H3>
          <Muted style={size(13.6)}>{`Removes everything ${APP.name} stored in this browser (accounts, activity, preferences).`}</Muted>
        </View>
        <Btn
          label="Clear data"
          kind="danger"
          icon={Trash2}
          row
          onPress={() =>
            // confirm() is a native dialog: a native alert with the same question (form.09)
            Alert.alert('', 'Delete all local data for this app?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'OK',
                onPress: async () => {
                  await clearAll();
                  // location.href = '/' reloads the app with nothing stored: signed out, default appearance
                  logout();
                  reset();
                  router.replace('/');
                },
              },
            ])
          }
        />
      </Card>
    </Page>
  );
}

const AVATARS = ['😎', '🙂', '🦊', '🐼', '🦁', '🐯', '🚀', '🌟', '🎧', '🧑‍💻', '👩‍🎨', '🏄'];

export function Profile({ stats = [] }: { stats?: { label: string; value: number }[] }) {
  const t = useTheme();
  const { user, updateProfile, changePassword } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone || '', city: user?.city || '', bio: user?.bio || '' });
  const [pw, setPw] = useState({ old: '', nw: '' });
  const st = passwordStrength(pw.nw);
  const barColour = [BAD, BAD, WARN, '#eab308', GOOD, GOOD][st.score];
  if (!user) return null;
  const formLabel = { marginTop: 6 };
  return (
    <Page>
      {/* .profile-hero.card: a wrapping row, gap 20, centred; the 135deg accent-soft wash over the surface is not drawn (gap).
          The text column's max-content (twelve 34 dp buttons) does not fit beside the avatar, so it wraps below it. */}
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: t.accent, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <T style={{ fontSize: 44, lineHeight: 66 }}>{user.avatar}</T>
        </View>
        <View style={{ flexShrink: 1, width: '100%' }}>
          <H1>{user.name}</H1>
          <T style={{ color: t.c.muted, marginBottom: 8 }}>
            {user.email} ·{' '}
            {/* text.11: the inline .badge as a nested Text with its background; its 9 dp side padding as three no-break spaces at 12px */}
            <S style={[{ fontSize: 12, fontWeight: '700', color: t.accent, backgroundColor: t.accentSoft, textTransform: 'capitalize' }]}>
              {'\u00a0\u00a0\u00a0' + user.role + '\u00a0\u00a0\u00a0'}
            </S>{' '}
            · Joined {monthYear(user.joined)}
          </T>
          {/* .avatar-pick: a wrapping row, gap 6, margin-top 8; 34 x 34 buttons, radius 10, 1 dp border, surface-2, 18px */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {AVATARS.map((a) => (
              <Pressable
                key={a}
                accessibilityRole="button"
                accessibilityLabel={a}
                onPress={() => updateProfile({ avatar: a })}
                style={[
                  { width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: t.c.border, backgroundColor: t.c.surface2, alignItems: 'center', justifyContent: 'center' },
                  user.avatar === a ? { borderColor: t.accent, boxShadow: `0 0 0 3px ${t.accentSoft}` } : null,
                ]}
              >
                <T style={{ fontSize: 18, lineHeight: undefined, includeFontPadding: false }}>{a}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>
      {stats.length > 0 ? (
        // .grid.stats of .card.mini-stat: centred, strong 1.5rem on its own line, the small on a 22.5 line
        <View style={{ gap: t.gap }}>
          {stats.map((s) => (
            <Card key={s.label} style={{ alignItems: 'center' }}>
              <T style={[size(24), font('700'), { textAlign: 'center' }]}>{String(s.value)}</T>
              <T style={[{ fontSize: 12.5, lineHeight: 22.5, color: t.c.muted, textAlign: 'center' }]}>{s.label}</T>
            </Card>
          ))}
        </View>
      ) : null}
      {/* .grid.two of .card.form: one column; each form a column with gap 8 */}
      <View style={{ gap: t.gap }}>
        <Card style={{ gap: 8 }}>
          <H3>Personal details</H3>
          <Label text="Name" style={formLabel} />
          <Field value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
          <Label text="Phone" style={formLabel} />
          <Field value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} placeholder="+91" />
          <Label text="City" style={formLabel} />
          <Field value={f.city} onChangeText={(v) => setF({ ...f, city: v })} />
          <Label text="Bio" style={formLabel} />
          <Field rows={3} value={f.bio} onChangeText={(v) => setF({ ...f, bio: v })} />
          <Btn
            label="Save changes"
            kind="primary"
            block
            onPress={() => {
              if (!f.name) return Alert.alert('Please fill out this field.');
              updateProfile(f);
              toast('Profile saved');
            }}
          />
        </Card>
        <Card style={{ gap: 8 }}>
          <H3>Change password</H3>
          <Label text="Current password" style={formLabel} />
          <Field secureTextEntry value={pw.old} onChangeText={(v) => setPw({ ...pw, old: v })} />
          <Label text="New password" style={formLabel} />
          <Field secureTextEntry value={pw.nw} onChangeText={(v) => setPw({ ...pw, nw: v })} />
          {/* .strength: the bar, then the small (.78rem, muted) on a line of the body's 22.5 */}
          <View>
            <Progress value={st.pct} color={barColour} />
            <T style={[{ fontSize: 11.7, lineHeight: 22.5, color: t.c.muted }]}>{pw.nw ? st.label : ' '}</T>
          </View>
          <Btn
            label="Update password"
            kind="primary"
            block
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
  const t = useTheme();
  return (
    // .page.center, padding-top 80: the link button is a stretched flex item of the page column
    <Page>
      <View style={{ paddingTop: 80, gap: t.gap }}>
        <T style={{ fontSize: 72, lineHeight: 108, textAlign: 'center' }}>🧭</T>
        <View>
          <H1 style={{ textAlign: 'center' }}>Page not found</H1>
          <Muted style={{ textAlign: 'center' }}>The page you&apos;re looking for wandered off.</Muted>
        </View>
        <Btn label="Go home" kind="primary" link block onPress={() => router.replace('/')} />
      </View>
    </Page>
  );
}
