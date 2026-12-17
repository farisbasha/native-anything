// Port of src/components/Layout.jsx at phone width (the @media (max-width: 1080px) and (max-width: 720px) rules apply at 384 dp):
// the nav pill is hidden, the menu button opens the slide-over drawer, the CTA reads "+ Bill".
// The header is `position: relative`, so it scrolls with the page: header, content and footer are in the one vertical
// ScrollView (stack.08). The drawer, its scrim and dialogs are `position: fixed`: overlays outside it (stack.09).
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { useStore } from '../store';
import { BASE, R, font } from '../theme';
import { IconBtn } from './ui';
import { reseed } from '../determinism';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '▦', end: true },
  { to: '/customers', label: 'Customers', icon: '👥' },
  { to: '/products', label: 'Inventory', icon: '📦' },
  { to: '/billing', label: 'New Bill', icon: '🧾' },
  { to: '/bills', label: 'Bills', icon: '📄' },
  { to: '/reports', label: 'Reports', icon: '📊' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
] as const;

/** routing.10: a forward link pushes a screen. determinism.02: the seeded sequence restarts at every navigation. */
export function go(to: string) {
  reseed();
  router.push(to as never);
}
/** routing.11: a "back" or "home" link goes to the existing screen instead of stacking a copy. */
export function goBack(to: string) {
  reseed();
  router.navigate(to as never);
}

function BrandText({ hiddenLabels }: { hiddenLabels?: boolean }) {
  const t = useStore().theme;
  const { settings } = useStore();
  // `.brand-text { display: flex; flex-direction: column; line-height: 1.1 }`
  return (
    <View style={{ flexShrink: 1 }}>
      <Text
        accessibilityLabel={hiddenLabels ? settings.shopName : undefined}
        style={[font(20, 400, 1.1, { serif: true, em: -0.02 }), { color: t.pillFg }]}
      >
        {settings.shopName}
      </Text>
      <Text
        accessibilityLabel={hiddenLabels ? 'Grocery Management' : undefined}
        style={[font(9.5, 400, 1.1, { em: 0.08, upper: true }), { color: t.textFaint }]}
      >
        Grocery Management
      </Text>
    </View>
  );
}

function BrandMark({ hiddenLabel }: { hiddenLabel?: boolean }) {
  const t = useStore().theme;
  // `.brand-mark`: 30 x 30, radius 8, 15 px, centred; the line height is the link's 1.5.
  return (
    <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: t.markBg, alignItems: 'center', justifyContent: 'center' }}>
      <Text accessibilityLabel={hiddenLabel ? '🛒' : undefined} style={[font(15), { color: t.markFg }]}>
        🛒
      </Text>
    </View>
  );
}

function Header({ onMenu }: { onMenu: () => void }) {
  const { theme: t, settings, setTheme } = useStore();
  const dark = settings.theme === 'dark';
  // Items of a CSS flex row may shrink (initial `flex-shrink: 1`); React Native's default is 0, so it is set on each item.
  return (
    <View style={{ paddingTop: 10, paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, flexShrink: 1 }}>
          <IconBtn glyph="☰" label="Toggle menu" onPress={onMenu} size={38} radius={R.pill} style={{ flexShrink: 1 }} />
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`🛒 ${settings.shopName} Grocery Management`}
            onPress={() => goBack('/')}
            style={{
              flexShrink: 1,
              flexDirection: 'row',
              alignItems: 'center',
              columnGap: 10,
              paddingTop: 6,
              paddingBottom: 6,
              paddingLeft: 8,
              paddingRight: 14,
              backgroundColor: t.pillBg,
              borderWidth: 1,
              borderColor: t.pillBorder,
              borderRadius: R.pill,
              shadowColor: '#0b0b0d',
              shadowOpacity: 0.07,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 6 },
              elevation: 3,
            }}
          >
            <BrandMark />
            <BrandText />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, flexShrink: 1 }}>
          <IconBtn
            glyph={dark ? '☀️' : '🌙'}
            label="Toggle dark mode"
            onPress={() => setTheme(dark ? 'light' : 'dark')}
            size={38}
            radius={R.pill}
            bg={t.pillBg}
            border={t.pillBorder}
            style={{ flexShrink: 1 }}
          />
          {/* `.btn-orbid-cta`; at <= 720 px its first span is hidden and `::before { content: '+ Bill' }` is drawn instead */}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="+ Bill"
            onPress={() => go('/billing')}
            style={{
              flexShrink: 1,
              flexDirection: 'row',
              alignItems: 'center',
              columnGap: 8,
              paddingVertical: 9,
              paddingHorizontal: 15,
              borderRadius: R.pill,
              backgroundColor: t.ctaBg,
              borderWidth: 1,
              borderColor: t.ctaBg,
              shadowColor: '#0b0b0d',
              shadowOpacity: 0.18,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 4,
            }}
          >
            <Text style={[font(12.5, 500), { color: t.ctaFg }]}>+ Bill</Text>
            <Text aria-hidden style={[font(13, 500), { color: t.ctaFg, opacity: 0.85 }]}>
              ↪
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * `.mobile-drawer`: fixed, left 0, top 0, bottom 0, 260 wide, padding 18 14, `transform: translateX(-100%)` until opened.
 * Closed, it is still in the page (off screen), and the original lists its texts as screen-reader-only: they are
 * accessibility labels here (a11y.06), and the drawer stays mounted off screen as on the web.
 */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { theme: t, customers, bills, lowStockProducts } = useStore();
  const pathname = usePathname();
  const hidden = !open;
  return (
    <View
      accessibilityLabel="Mobile navigation"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 260,
        backgroundColor: t.surface,
        borderRightWidth: 1,
        borderRightColor: t.border,
        paddingVertical: 18,
        paddingHorizontal: 14,
        transform: [{ translateX: open ? 0 : -260 }],
        shadowColor: '#0b0b0d',
        shadowOpacity: 0.14,
        shadowRadius: 44,
        shadowOffset: { width: 0, height: 20 },
        elevation: 12,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 14,
          borderBottomWidth: 1,
          borderBottomColor: t.border,
          marginBottom: 12,
        }}
      >
        {/* `.brand-pill.flat`: no background, border, shadow or padding */}
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, flexShrink: 1 }}>
          <BrandMark hiddenLabel={hidden} />
          <BrandText hiddenLabels={hidden} />
        </View>
        <IconBtn glyph="×" label="Close menu" onPress={onClose} glyphLabel={hidden} />
      </View>
      <View style={{ rowGap: 4, flex: 1 }}>
        {NAV.map((n) => {
          const active = 'end' in n && n.end ? pathname === '/' : pathname.startsWith(n.to);
          const badge =
            n.to === '/customers' && customers.length > 0
              ? { n: customers.length, warn: false }
              : n.to === '/products' && lowStockProducts.length > 0
                ? { n: lowStockProducts.length, warn: true }
                : n.to === '/bills' && bills.length > 0
                  ? { n: bills.length, warn: false }
                  : null;
          const fg = active ? t.navActiveFg : t.navLink;
          const name = `${n.icon} ${n.label}${badge ? ` ${badge.n}` : ''}`;
          return (
            // a11y.07: the active link only looks active (no accessibilityState).
            <Pressable
              key={n.to}
              accessibilityRole="link"
              accessibilityLabel={name}
              onPress={() => {
                onClose();
                go(n.to);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 6,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 7,
                backgroundColor: active ? t.navActiveBg : undefined,
              }}
            >
              <Text accessibilityLabel={hidden ? n.icon : undefined} style={[font(12.5, 500), { color: fg }]}>
                {n.icon}
              </Text>
              <Text accessibilityLabel={hidden ? n.label : undefined} style={[font(12.5, 500), { color: fg }]}>
                {n.label}
              </Text>
              {badge ? (
                <View
                  style={{
                    paddingHorizontal: 6,
                    borderRadius: 999,
                    backgroundColor: badge.warn ? t.warnLight : active ? t.navBadgeActiveBg : t.navBadgeBg,
                  }}
                >
                  <Text
                    accessibilityLabel={hidden ? String(badge.n) : undefined}
                    style={[font(10.5, 600, 1.6), { color: badge.warn ? t.warn : fg }]}
                  >
                    {String(badge.n)}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <View style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: t.border }}>
        {/* `.btn.btn-primary.btn-block` link: "+ New Bill " and the aria-hidden arrow are two flex items (gap 7) */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="+ New Bill"
          onPress={() => {
            onClose();
            go('/billing');
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: 7,
            paddingVertical: 9,
            paddingHorizontal: 15,
            borderRadius: R.sm,
            borderWidth: 1,
            borderColor: t.primary,
            backgroundColor: t.primary,
          }}
        >
          <Text style={[font(BASE, 500), { color: t.primaryInk }]}>+ New Bill</Text>
          <Text
            aria-hidden={!hidden}
            accessibilityLabel={hidden ? '↪' : undefined}
            style={[font(13, 500), { color: t.primaryInk, opacity: 0.85 }]}
          >
            ↪
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Footer() {
  const { theme: t, settings } = useStore();
  // `.app-footer` at <= 720 px: a column with gap 4, padding 16 24, border-top, surface, muted 12 px.
  return (
    <View style={{ rowGap: 4, paddingVertical: 16, paddingHorizontal: 24, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.surface }}>
      <Text style={[font(12), { color: t.textMuted }]}>{settings.shopName}</Text>
      <Text style={[font(12), { color: t.textMuted }]}>Offline-first · data stays in your browser</Text>
    </View>
  );
}

/** The page frame of every route. `overlay` holds the page's dialogs (fixed, over everything). */
export function Shell({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  const t = useStore().theme;
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  // pre-port.08: the app area starts below the status bar and ends above the navigation bar.
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <Header onMenu={() => setOpen((o) => !o)} />
          {/* `.content` at <= 720 px: padding 14 14 28; `.page`: a column with gap 22 */}
          <View style={{ flex: 1, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 28 }}>
            <View style={{ rowGap: 22 }}>{children}</View>
          </View>
          <Footer />
        </ScrollView>
        {/* `.sidebar-overlay` when the drawer is open: rgba(7, 7, 9, 0.52), a tap closes it */}
        {open ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(7, 7, 9, 0.52)' }]} onTouchEnd={() => setOpen(false)} /> : null}
        <Drawer open={open} onClose={() => setOpen(false)} />
        {overlay}
      </View>
    </View>
  );
}
