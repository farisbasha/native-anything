// Port of src/components/Layout.jsx and App.jsx's Shell, at the phone width (the max-width: 860px rules of base.css):
// the sidebar is an off-canvas drawer opened by "Menu", the topbar is sticky (drawn outside the ScrollView, stack.08),
// and the page scrolls under it (.content padding 16). routing.12: one header for every screen, the active item from usePathname().
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Bell, Coffee, LogOut, Menu, Monitor, Moon, Search, Settings, Sparkles, Sun, Timer, User } from 'lucide-react-native';
import { APP } from '../lib/config';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { font, mix, useTheme, useT } from '../lib/theme';
import { Badge, Gradient, IconButton, OverlayHost, PLACEHOLDER } from './ui';
import { KeyboardScroll } from './KeyboardScroll';

const THEME_ICON = { light: Sun, dark: Moon, midnight: Sparkles, sepia: Coffee, system: Monitor };

type Note = { icon?: string; text: string; time?: string };

/** NavLink's `end` rule for "/", a prefix match for the others (react-router 6). */
const isActive = (path: string, to: string, end: boolean) => (end ? path === to : path === to || path.startsWith(to + '/'));

function NavItem({ to, label, icon: Icon, end, onPress }: { to?: string; label: string; icon: typeof User; end?: boolean; onPress?: () => void }) {
  const t = useT();
  const path = usePathname();
  const active = to ? isActive(path, to, !!end) : false;
  const fg = active ? t.accent : t.muted;
  return (
    <Pressable
      // a11y.07: the active link gets its look only, no accessibilityState
      accessibilityRole={to ? 'link' : 'button'}
      accessibilityLabel={label}
      onPress={onPress ?? (() => to && router.navigate(to as never))}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: active ? t.accentSoft : 'transparent' }}
    >
      {active ? <View style={{ position: 'absolute', left: -12, top: 8, bottom: 8, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: t.accent }} /> : null}
      <Icon size={18} color={fg} />
      {/* <a> inherits line-height 1.5; the Log out <button> keeps the UA's `normal` (its class sets the size, not the line height) */}
      <Text style={[font(14.72, 600, to ? 1.5 : 0), { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** The sidebar while it is off canvas: the web lists its texts as visually hidden; a11y.06, labels and never visible Text. */
function HiddenSidebar() {
  const labels = [APP.logo, APP.name, APP.short, ...APP.nav.flatMap((n) => [n.label, n.label]), 'Profile', 'Profile', 'Settings', 'Settings', 'Log out', 'Log out'];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'hidden', opacity: 0 }}>
      {labels.map((l, i) => (
        <View key={i} accessible accessibilityLabel={l} style={{ width: 1, height: 1 }} />
      ))}
    </View>
  );
}

function Sidebar({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { user, logout } = useAuth();
  const items = APP.nav.filter((n) => !n.role || n.role === user?.role || user?.role === 'admin');
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 248,
        zIndex: 40,
        elevation: 24,
        backgroundColor: t.surface,
        borderRightWidth: 1,
        borderRightColor: t.border,
        paddingVertical: 18,
        paddingHorizontal: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 18 }}>
        <Gradient colors={[t.accent, t.accent2]} style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[font(22), { color: t.text }]}>{APP.logo}</Text>
        </Gradient>
        <View>
          <Text style={[font(17.6, 700, 1.5, -0.02), { color: t.text }]}>{APP.name}</Text>
          <Text style={[font(12), { color: t.muted }]}>{APP.short}</Text>
        </View>
      </View>
      <View style={{ gap: 2, flex: 1 }}>
        {items.map((n) => (
          <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} end={n.to === '/'} />
        ))}
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10, gap: 2 }}>
        <NavItem to="/profile" label="Profile" icon={User} />
        <NavItem to="/settings" label="Settings" icon={Settings} />
        <NavItem
          label="Log out"
          icon={LogOut}
          onPress={() => {
            onClose();
            logout();
            router.navigate('/login');
          }}
        />
      </View>
    </View>
  );
}

function Topbar({ notifications, onMenu, headerExtra }: { notifications: Note[]; onMenu: () => void; headerExtra: ReactNode }) {
  const t = useT();
  const { user } = useAuth();
  const { prefs, cycle } = useTheme();
  const [bell, setBell] = useState(false);
  const [q, setQ] = useState('');
  const path = usePathname();
  useEffect(() => setBell(false), [path]);
  const ThemeIcon = THEME_ICON[prefs.theme] || Monitor;
  return (
    <View
      style={{
        zIndex: 30,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
        // color-mix(in srgb, var(--bg) 80%, transparent); its backdrop-filter blur has no tested mapping (SKILL.md)
        backgroundColor: mix(t.bg, 80, 'transparent'),
        borderBottomWidth: 1,
        borderBottomColor: t.border,
      }}
    >
      <IconButton label="Menu" onPress={onMenu}>
        <Menu size={20} color={t.text} />
      </IconButton>
      {/* .search: flex 1, max-width 460, pill, --surface, 1 px --border, padding 0 14, gap 8, --muted icon, margin-right auto */}
      <View
        style={{
          flex: 1,
          flexShrink: 1,
          minWidth: 0,
          maxWidth: 460,
          marginRight: 'auto',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: 999,
          paddingHorizontal: 14,
        }}
      >
        <Search size={16} color={t.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={APP.searchPlaceholder || 'Search…'}
          placeholderTextColor={PLACEHOLDER}
          accessibilityLabel={APP.searchPlaceholder || 'Search…'}
          returnKeyType="search"
          onSubmitEditing={() => router.navigate({ pathname: '/exercises', params: { q } })}
          style={[font(15), { flex: 1, minWidth: 0, color: t.text, paddingVertical: 9, paddingHorizontal: 0, includeFontPadding: false }]}
        />
      </View>
      {headerExtra}
      <View style={{ zIndex: 50 }}>
        <IconButton label="Notifications" onPress={() => setBell((b) => !b)}>
          <Bell size={18} color={t.text} />
          {notifications.length > 0 ? (
            <View style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 999, backgroundColor: t.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
              <Text style={[font(10, 700, 0), { color: '#ffffff' }]}>{notifications.length}</Text>
            </View>
          ) : null}
        </IconButton>
        {bell ? (
          <View
            style={{
              position: 'absolute',
              right: 0,
              top: 44,
              width: 300,
              gap: 10,
              zIndex: 50,
              elevation: 16,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: t.radius,
              padding: t.pad,
            }}
          >
            <Text style={[font(15, 700), { color: t.text }]}>Notifications</Text>
            {notifications.length === 0 ? <Text style={[font(13.6), { color: t.muted }]}>You're all caught up 🎉</Text> : null}
            {notifications.slice(0, 6).map((n, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <Text style={[font(14.08), { color: t.text }]}>{n.icon || '🔔'}</Text>
                <View style={{ flexShrink: 1 }}>
                  <Text style={[font(14.08), { color: t.text }]}>{n.text}</Text>
                  {n.time ? <Text style={[font(14.08 / 1.2), { color: t.muted }]}>{n.time}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <IconButton label="Switch theme" onPress={cycle}>
        <ThemeIcon size={18} color={t.text} />
      </IconButton>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={user?.avatar || user?.name?.[0] || ''}
        onPress={() => router.navigate('/profile')}
        style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft, borderWidth: 2, borderColor: t.accent }}
      >
        <Text style={[font(18), { color: t.accent }]}>{user?.avatar || user?.name?.[0]}</Text>
      </Pressable>
    </View>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const t = useT();
  const s = useStore();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const notes: Note[] = [
    ...(s.active ? [{ icon: '⏱️', text: `Workout “${s.active.name}” is still running` }] : []),
    { icon: '🔥', text: `${s.streak}-day streak — train today to keep it` },
    { icon: '💧', text: 'Drink a glass of water' },
  ];
  const headerExtra = s.active ? (
    <Pressable accessibilityRole="link" accessibilityLabel="Live workout" onPress={() => router.navigate('/session')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: t.bad }}>
        <Timer size={13} color="#ffffff" />
        <Text style={[font(12, 700), { color: '#ffffff', textTransform: 'capitalize' }]}>Live workout</Text>
      </View>
    </Pressable>
  ) : (
    <Badge>🔥 {s.streak} days</Badge>
  );
  return (
    <OverlayHost>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        {open ? <Sidebar onClose={() => setOpen(false)} /> : <HiddenSidebar />}
        {open ? <Pressable accessible={false} onPress={() => setOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 35, elevation: 20, backgroundColor: 'rgba(0, 0, 0, 0.45)' }} /> : null}
        <Topbar notifications={notes} onMenu={() => setOpen(true)} headerExtra={headerExtra} />
        <KeyboardScroll key={path} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          {children}
        </KeyboardScroll>
      </View>
    </OverlayHost>
  );
}
