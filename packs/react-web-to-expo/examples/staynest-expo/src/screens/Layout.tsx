// components/Layout.jsx and the Shell of App.jsx: the sidebar (off-canvas below 860px), the top bar and the page.
import { useEffect, useState, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Menu, LogOut, Sun, Moon, Monitor, Sparkles, Coffee, Settings, User, Bell, Search } from 'lucide-react-native';
import { APP, type IconType } from '../lib/config';
import { useAuth } from '../state/auth';
import { useStore, tripStatus } from '../state/store';
import { nightsBetween, today } from '../lib/data';
import { T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { Card, Grad, IconBtn, PLACEHOLDER } from '../ui/kit';
import { alpha, BAD } from '../ui/tokens';

const THEME_ICON: Record<string, IconType> = { light: Sun, dark: Moon, midnight: Sparkles, sepia: Coffee, system: Monitor };

type Note = { icon: string; text: string; time?: string };

/** .nav-item: row, gap 12, padding 10 12, radius 10, .92rem 600 in the muted colour; active: the accent on accent-soft. */
function NavItem({ to, label, icon: Icon, active, onPress }: { to?: string; label: string; icon: IconType; active?: boolean; onPress?: () => void }) {
  const t = useTheme();
  const fg = active ? t.accent : t.c.muted;
  return (
    <Pressable
      accessibilityRole={to ? 'link' : 'button'}
      accessibilityLabel={label}
      onPress={onPress ?? (() => to && router.navigate(to as '/'))}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: active ? t.accentSoft : 'transparent' }}
    >
      {/* .nav-item.active::before: a 4 dp accent bar at the sidebar's edge (left -12), 8 dp in from the top and bottom */}
      {active ? <View style={{ position: 'absolute', left: -12, top: 8, bottom: 8, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: t.accent }} /> : null}
      <Icon size={18} color={fg} />
      {/* a button keeps the user-agent `line-height: normal` (.nav-item sets no line height): the font's own line box */}
      <T accessibilityLabel={label} style={[size(14.72), font('600'), { color: fg }, to ? null : { lineHeight: undefined, includeFontPadding: false }]}>
        {label}
      </T>
    </Pressable>
  );
}

/**
 * aside.sidebar: 248 wide, the app area's height (100vh), padding 18 12. Below 860px it is `position: fixed` and moved off screen
 * with `transform: translateX(-100%)` while closed, not hidden: it stays in the accessibility tree, so it stays mounted, placed at
 * left -248 by layout, every plain text labelled with its string (a11y.10).
 */
function Sidebar({ open, close }: { open: boolean; close: () => void }) {
  const t = useTheme();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const items = APP.nav.filter((n) => !n.role || n.role === user?.role || user?.role === 'admin');
  // NavLink: `end` for "/" (exact), otherwise the path or a path below it
  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/'));
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: open ? 0 : -248,
        width: 248,
        backgroundColor: t.c.surface,
        borderRightWidth: 1,
        borderRightColor: t.c.border,
        paddingVertical: 18,
        paddingHorizontal: 12,
        zIndex: 40,
        elevation: open ? 16 : 0,
      }}
    >
      {/* .brand: row, gap 10, padding 4 10 18 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 18 }}>
        <Grad deg={135} colors={[t.accent, t.accent2]} style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <T accessibilityLabel={APP.logo} style={size(22)}>
            {APP.logo}
          </T>
        </Grad>
        <View>
          <T accessibilityLabel={APP.name} style={[size(17.6), font('700'), { letterSpacing: -0.352 }]}>
            {APP.name}
          </T>
          <T accessibilityLabel={APP.short} style={[size(12), { color: t.c.muted, lineHeight: 18 }]}>
            {APP.short}
          </T>
        </View>
      </View>
      <View style={{ gap: 2, flex: 1 }}>
        {items.map((n) => (
          <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} active={isActive(n.to)} />
        ))}
      </View>
      {/* .sidebar-foot: a top border, padding-top 10, gap 2 */}
      <View style={{ borderTopWidth: 1, borderTopColor: t.c.border, paddingTop: 10, gap: 2 }}>
        <NavItem to="/profile" label="Profile" icon={User} active={isActive('/profile')} />
        <NavItem to="/settings" label="Settings" icon={Settings} active={isActive('/settings')} />
        <NavItem
          label="Log out"
          icon={LogOut}
          onPress={() => {
            close();
            logout();
            router.replace('/login');
          }}
        />
      </View>
    </View>
  );
}

/**
 * header.topbar: sticky, so outside the page's scroll view (stack.08); a row, gap 8, padding 10 16 below 860px, a bottom border,
 * the page colour at 80 % (its backdrop blur is not drawn). Its height is the padding plus the tallest item, the search form
 * (input 22.5 + 9 + 9, border 1 + 1), plus the border (stack.10).
 */
function Topbar({ openMenu, notifications, onSearch, headerExtra }: { openMenu: () => void; notifications: Note[]; onSearch: (q: string) => void; headerExtra: ReactNode }) {
  const t = useTheme();
  const { user } = useAuth();
  const [bell, setBell] = useState(false);
  const [q, setQ] = useState('');
  const pathname = usePathname();
  useEffect(() => setBell(false), [pathname]);
  const ThemeIcon = THEME_ICON[t.prefs.theme] || Monitor;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
        backgroundColor: alpha(t.c.bg, 0.8),
        borderBottomWidth: 1,
        borderBottomColor: t.c.border,
        zIndex: 30,
      }}
    >
      <IconBtn icon={Menu} size={20} name="Menu" onPress={openMenu} />
      {/* form.search: flex 1 (it shrinks, as a flex item does on the web), max 460, pill, padding 0 14, gap 8, margin-right auto */}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          maxWidth: 460,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: t.c.surface,
          borderWidth: 1,
          borderColor: t.c.border,
          borderRadius: 999,
          paddingHorizontal: 14,
          marginRight: 'auto',
        }}
      >
        <Search size={16} color={t.c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => onSearch(q)}
          returnKeyType="search"
          placeholder={APP.searchPlaceholder || 'Search…'}
          placeholderTextColor={PLACEHOLDER}
          accessibilityLabel={APP.searchPlaceholder || 'Search…'}
          autoCapitalize="none"
          autoCorrect={false}
          numberOfLines={1}
          style={{ flex: 1, minWidth: 0, height: 40.5, paddingVertical: 9, paddingHorizontal: 0, fontSize: 15, lineHeight: 22.5, color: t.c.text, ...font('400') }}
        />
      </View>
      {headerExtra}
      {/* .bell-wrap with the count dot (top 2, right 2, min 16 x 16, the bad colour, 10px 700) */}
      <View>
        <IconBtn icon={Bell} name="Notifications" onPress={() => setBell((b) => !b)} />
        {notifications.length > 0 ? (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 999, backgroundColor: BAD, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}
          >
            <T style={[size(10, 1.1), font('700'), { color: '#ffffff' }]}>{String(notifications.length)}</T>
          </View>
        ) : null}
        {bell ? (
          // .dropdown: under the bell (top 44, right 0), 300 wide, a card with gap 10
          <Card style={{ position: 'absolute', right: 0, top: 44, width: 300, gap: 10, zIndex: 50, elevation: 16 }}>
            <T style={font('700')}>Notifications</T>
            {notifications.length === 0 ? <T style={[size(13.6), { color: t.c.muted }]}>You're all caught up 🎉</T> : null}
            {notifications.slice(0, 6).map((n, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <T style={size(14.08)}>{n.icon || '🔔'}</T>
                <View style={{ flexShrink: 1 }}>
                  <T style={size(14.08)}>{n.text}</T>
                  {n.time ? <T style={[size(11.73), { color: t.c.muted }]}>{n.time}</T> : null}
                </View>
              </View>
            ))}
          </Card>
        ) : null}
      </View>
      <IconBtn icon={ThemeIcon} name="Switch theme" onPress={t.cycle} />
      {/* NavLink.avatar: 36 x 36 circle, accent-soft, a 2 dp accent border, the emoji at 18px */}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={user?.avatar || user?.name?.[0]}
        onPress={() => router.navigate('/profile')}
        style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft, borderWidth: 2, borderColor: t.accent }}
      >
        <T style={[size(18), { color: t.accent }]}>{user?.avatar || user?.name?.[0]}</T>
      </Pressable>
    </View>
  );
}

/** Shell of App.jsx around Layout: the notifications and the points badge in the top bar. */
export function Shell({ children }: { children: ReactNode }) {
  const t = useTheme();
  const { bookings, byId, wish, points, tier } = useStore();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  const upcoming = bookings.filter((b) => tripStatus(b) === 'upcoming');
  const notes: Note[] = [
    ...upcoming.map((b) => ({ icon: '🧳', text: `${byId(b.hotelId)?.name} in ${nightsBetween(today(), b.checkIn)} days`, time: b.checkIn })),
    { icon: '🏷️', text: 'Use MONSOON15 for 15% off this week' },
    ...(wish.length ? [{ icon: '❤️', text: `Prices dropped on ${wish.length} saved stay${wish.length > 1 ? 's' : ''}` }] : []),
  ];
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <Sidebar open={open} close={() => setOpen(false)} />
      {/* .scrim: rgba(0, 0, 0, .45) over the page while the menu is open; a press closes it */}
      {open ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.45)', zIndex: 35 }]} onTouchEnd={() => setOpen(false)} /> : null}
      <View style={{ flex: 1 }}>
        <Topbar
          openMenu={() => setOpen(true)}
          notifications={notes}
          onSearch={(q) => router.navigate(`/?q=${encodeURIComponent(q)}`)}
          headerExtra={
            // <span className="badge points">⭐ {points} · {tier.name}</span>: one text, no wrap
            <View style={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center', paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: t.accentSoft }}>
              <T numberOfLines={1} style={[size(12), font('700'), { color: t.accent, textTransform: 'capitalize' }]}>
                ⭐ {points} · {tier?.name}
              </T>
            </View>
          }
        />
        {children}
      </View>
    </View>
  );
}

/** .content (padding 16 below 860px) and .page (a column, gap var(--gap), max 1320): the one vertical scroll view of a screen. */
export function Page({ children, scrollRef }: { children: ReactNode; scrollRef?: Ref<ScrollView> }) {
  const t = useTheme();
  return (
    <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: t.gap }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}
