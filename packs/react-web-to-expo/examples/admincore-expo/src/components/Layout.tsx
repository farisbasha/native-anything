// Port of src/components/Layout.tsx at the phone width (global.css, @media (max-width: 800px)).
// The original is one Layout around <Outlet/>; here every workspace screen draws it around its content (routing.12), so the
// topbar, the drawer and a dialog of the page can be drawn over the whole app area.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { accessibleModules, moduleForPath, modules } from '../core/modules/registry';
import { useModuleScope } from '../app/useModuleScope';
import { config, useWorkspace } from '../app/context';
import { useColors } from '../app/branding';
import { HEADER, SCRIM, W, font } from '../theme';
import { Avatar, BrandMark, IconButton } from './ui';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Failure } from './shared';

/** app/moduleViews.ts: one icon per module. */
const moduleIcons: Record<string, IconName> = {
  dashboard: 'grid',
  users: 'users',
  activity: 'activity',
  access: 'shield',
  settings: 'settings',
};

export function WorkspaceScreen({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  const { t, identity, resolvedTheme, setTheme, signOut, providerMode } = useWorkspace();
  const c = useColors();
  const [mobile, setMobile] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const visible = accessibleModules(modules, useModuleScope());
  const current = moduleForPath(visible, pathname);
  if (!identity) return null;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* `.skip-link`: moved off screen until focused, so it is a name only (a11y.06). */}
      <View
        accessible
        accessibilityLabel={t('skipToContent')}
        style={{ position: 'absolute', top: 0, left: 0, width: 1, height: 1 }}
      />
      {mobile && (
        // `.mobile-scrim`: fixed, inset 0, #0009, z-index 9; a button named "Close navigation".
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('closeMenu')}
          onPress={() => setMobile(false)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: SCRIM, zIndex: 9 }}
        />
      )}
      {mobile && (
        // `.sidebar` (mobile-open): fixed, inset-block 0, start 0, width min(280px, 86vw) = 280 at 384 dp, column, gap 18,
        // chrome background, 1px end border, padding 16px 12px, z-index 10, box-shadow 0 0 30px #0002 (layout.05).
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: 280,
            flexDirection: 'column',
            gap: 18,
            backgroundColor: c.chrome,
            borderRightWidth: 1,
            borderRightColor: c.border,
            paddingVertical: 16,
            paddingHorizontal: 12,
            zIndex: 10,
            elevation: 8,
            shadowColor: '#000',
            shadowOpacity: 0.13,
            shadowRadius: 15,
          }}
        >
          {/* `.brand`: row, centred, gap 11, padding 0 5px 16px, min-height 54, bottom border. */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 11,
              paddingTop: 0,
              paddingHorizontal: 5,
              paddingBottom: 16,
              minHeight: 54,
              borderBottomWidth: 1,
              borderBottomColor: c.border,
            }}
          >
            <BrandMark />
            <View style={{ minWidth: 0, flexShrink: 1 }}>
              {/* `.brand-copy strong`: 15px, nowrap, ellipsis */}
              <Text numberOfLines={1} style={{ ...font(15), fontWeight: W[700], color: c.text }}>
                {config.name}
              </Text>
            </View>
            {/* `.mobile-close { margin-inline-start: auto }` */}
            <IconButton label={t('closeMenu')} icon="x" onPress={() => setMobile(false)} style={{ marginLeft: 'auto' }} />
          </View>
          {/* `nav`: grid, gap 5. NavLink: aria-label and title are the label; the active link has no state (a11y.07). */}
          <View style={{ gap: 5 }}>
            {visible.map((module) => {
              const active = module.path === pathname || (module.path === '/' && pathname === '');
              const color = active ? c.accentText : c.muted;
              return (
                <Pressable
                  key={module.id}
                  accessibilityRole="link"
                  accessibilityLabel={t(module.label)}
                  onPress={() => {
                    setMobile(false);
                    // routing.11: a NavLink to a route goes there without stacking a second copy of it.
                    router.navigate(module.path as never);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 43,
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 8,
                    backgroundColor: active ? c.accentSoft : 'transparent',
                    overflow: 'hidden',
                  }}
                >
                  <Icon name={moduleIcons[module.id]} size={18} color={color} hidden />
                  <Text numberOfLines={1} style={{ ...font(14), fontWeight: active ? W[650] : W[550], color }}>
                    {t(module.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {/* `.sidebar-bottom` (the collapse button) is display: none at the phone width. */}
        </View>
      )}
      {/* `.topbar`: height 64 (border included), sticky, row, centred, space-between, gap 12, padding-inline 14, chrome, bottom border. */}
      <View
        style={{
          height: HEADER,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingHorizontal: 14,
          backgroundColor: c.chrome,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        {/* `.header-start`: row, centred, gap 12 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, flexShrink: 1 }}>
          <IconButton label={t('openMenu')} icon="menu" expanded={mobile} onPress={() => setMobile((value) => !value)} />
          {/* `.breadcrumb`: 13px; `strong` bold, nowrap, ellipsis */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0, flexShrink: 1 }}>
            <Text numberOfLines={1} style={{ ...font(13), fontWeight: W[700], color: c.text }}>
              {current ? t(current.label) : t('pageMissing')}
            </Text>
          </View>
        </View>
        {/* `.header-actions`: row, centred, gap 5 at the phone width */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <IconButton
            label={t('toggleTheme')}
            icon={resolvedTheme === 'dark' ? 'sun' : 'moon'}
            onPress={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          />
          {/* `.header-divider`: 1 x 28, border colour (shown above 370 px) */}
          <View style={{ width: 1, height: 28, backgroundColor: c.border }} />
          {/* `.profile`: the avatar; `.profile-copy` is display: none at the phone width */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={identity.name} />
          </View>
          <IconButton
            label={t('signOut')}
            icon="logOut"
            disabled={loggingOut}
            onPress={() => {
              setLogoutError(false);
              setLoggingOut(true);
              void signOut()
                .then(
                  () => router.replace('/login'),
                  () => setLogoutError(true),
                )
                .finally(() => setLoggingOut(false));
            }}
          />
        </View>
      </View>
      {/* stack.08: the document scrolls; the sticky topbar stays outside. `.workspace-main` is at least the screen high, `.content`
          grows (flex: 1) and the footer ends the page. */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {/* `.content`: padding 22px 16px at the phone width */}
        <View style={{ flex: 1, paddingVertical: 22, paddingHorizontal: 16, minWidth: 0 }}>
          {logoutError && <Failure error={new Error('genericError')} />}
          {children}
        </View>
        {/* `.footer`: column at the phone width, muted, 11px, padding 14px 16px, top border */}
        <View style={{ paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.border, gap: 12 }}>
          <Text style={{ ...font(11), color: c.muted }}>
            {t(config.publicDemo ? 'publicDemoNotice' : providerMode === 'demo' ? 'demoNotice' : 'restNotice')}
          </Text>
        </View>
      </ScrollView>
      {overlay}
    </View>
  );
}
