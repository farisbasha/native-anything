// Port of src/features/settings/Settings.tsx, BrandingSettings.tsx and PublicDemoSettings.tsx (the last draws nothing outside
// the public demo build, which is not the captured one).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { config, useWorkspace } from '../../app/context';
import { useBranding, useColors } from '../../app/branding';
import { accentIds, accentPalettes } from '../../core/branding/palette';
import { APP_VERSION } from '../../core/version';
import { PageHeading } from '../../components/shared';
import { WorkspaceScreen } from '../../components/Layout';
import { BrandMark, Button, H2, useSurface } from '../../components/ui';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import { W, font } from '../../theme';

/** `.surface.panel` (padding 17 at the phone width) with `.panel-heading` (margin-bottom 20) around an h2 */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  const surface = useSurface();
  return (
    <View style={[surface, { padding: 17 }]}>
      <View style={{ marginBottom: 20 }}>
        <H2>{title}</H2>
      </View>
      {children}
    </View>
  );
}

/**
 * `.option-grid`: equal columns (3, or 2 for languages), gap 7 (phone). `.setting-option`: surface-alt, text colour, 1px border,
 * radius 10, padding 12px 5px (phone), centred, gap 10; the icon at 23px muted (no aria-hidden); `strong` bold.
 * `.selected`: accent border, accent-soft, accent-text. aria-pressed has no React Native state (PORT-LOG.md).
 */
function OptionGrid({ items }: { items: { key: string; icon: IconName; label: string; selected: boolean; onPress: () => void }[] }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const each = width ? (width - 7 * (items.length - 1)) / items.length : undefined;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap: 7 }}>
      {items.map((item) => (
        <Pressable
          key={item.key}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          onPress={item.onPress}
          style={{
            width: each,
            flexGrow: each ? 0 : 1,
            backgroundColor: item.selected ? c.accentSoft : c.surfaceAlt,
            borderWidth: 1,
            borderColor: item.selected ? c.accent : c.border,
            borderRadius: 10,
            paddingVertical: 12,
            paddingHorizontal: 5,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <Icon name={item.icon} size={23} color={item.selected ? c.accentText : c.muted} />
          <Text style={{ ...font(14), fontWeight: W[700], color: item.selected ? c.accentText : c.text, textAlign: 'center' }}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function BrandingSettings() {
  const { t, resolvedTheme } = useWorkspace();
  const c = useColors();
  const { accent, setAccent, resetAccent, storageError } = useBranding();
  const [width, setWidth] = useState(0);
  // `.accent-options`: grid, repeat(auto-fit, minmax(min(100%, 106px), 1fr)), gap 8
  const columns = width ? Math.max(1, Math.floor((width + 8) / (Math.min(width, 106) + 8))) : 1;
  const each = width ? (width - 8 * (columns - 1)) / columns : undefined;
  return (
    <Panel title={t('brandingTitle')}>
      {/* `.brand-preview`: row, centred, gap 12, padding 14, 1px border, surface-alt, radius 9, margin-bottom 18 */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 14,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surfaceAlt,
          borderRadius: 9,
          marginBottom: 18,
        }}
      >
        <BrandMark />
        <Text style={{ ...font(14), fontWeight: W[700], color: c.text, flexShrink: 1 }}>{config.name}</Text>
      </View>
      {/* `.accent-heading`: row, centred, space-between, wrap, gap 10, margin-bottom 12; h3 14px / 600 */}
      <View
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}
      >
        <Text accessibilityRole="header" style={{ ...font(14), fontWeight: W[600], color: c.text }}>
          {t('accentColor')}
        </Text>
        {config.allowAccentCustomization && (
          <Button small label={t('resetAccent')} icon="rotateCcw" iconHidden onPress={resetAccent} />
        )}
      </View>
      {config.allowAccentCustomization ? (
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {accentIds.map((id) => {
            const on = accent === id;
            return (
              // `.accent-option`: column, centred, gap 7, padding 12px 7px, 1px border, radius 8, text colour on surface-alt;
              // `.selected`: accent border, accent-text, accent-soft. `.accent-sample`: 28 circle in the accent, a 16px check.
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={t(id)}
                onPress={() => setAccent(id)}
                style={{
                  width: each,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  paddingVertical: 12,
                  paddingHorizontal: 7,
                  borderWidth: 1,
                  borderColor: on ? c.accent : c.border,
                  borderRadius: 8,
                  backgroundColor: on ? c.accentSoft : c.surfaceAlt,
                }}
              >
                <View
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: accentPalettes[id][resolvedTheme].primary,
                  }}
                >
                  {on && <Icon name="check" size={16} color={resolvedTheme === 'dark' ? '#111111' : '#ffffff'} hidden />}
                </View>
                <Text style={{ ...font(14), color: on ? c.accentText : c.text, textAlign: 'center' }}>{t(id)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={{ ...font(14), color: c.muted }}>
          {t('accentLocked')} · {t(accent)}
        </Text>
      )}
      {storageError && (
        <Text accessibilityLiveRegion="assertive" style={{ ...font(14), color: c.red, marginTop: 12 }}>
          {t('accentStorageFailed')}
        </Text>
      )}
    </Panel>
  );
}

export function Settings() {
  const { t, theme, setTheme, locale, setLocale } = useWorkspace();
  const c = useColors();
  const themes = [
    { value: 'light', icon: 'sun' },
    { value: 'dark', icon: 'moon' },
    { value: 'system', icon: 'monitor' },
  ] as const;
  // `.settings-detail`: row, space-between, gap 12, top border, padding 12px 0, muted; `strong` in the text colour
  const detail = (label: string, value: string) => (
    <View
      style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: c.border, paddingVertical: 12 }}
    >
      <Text style={{ ...font(14), color: c.muted }}>{label}</Text>
      <Text style={{ ...font(14), fontWeight: W[700], color: c.text }}>{value}</Text>
    </View>
  );
  return (
    <WorkspaceScreen>
      <PageHeading title={t('settings')} />
      {/* `.settings-stack`: grid, gap 17 */}
      <View style={{ gap: 17 }}>
        <Panel title={t('appearance')}>
          <OptionGrid
            items={themes.map((item) => ({
              key: item.value,
              icon: item.icon,
              label: t(item.value),
              selected: theme === item.value,
              onPress: () => setTheme(item.value),
            }))}
          />
        </Panel>
        <Panel title={t('language')}>
          <OptionGrid
            items={(['en', 'ar'] as const).map((value) => ({
              key: value,
              icon: 'globe' as const,
              label: t(value === 'en' ? 'english' : 'arabic'),
              selected: locale === value,
              onPress: () => setLocale(value),
            }))}
          />
        </Panel>
        <BrandingSettings />
        <Panel title={t('about')}>
          {detail(t('version'), APP_VERSION)}
          {detail(t('provider'), config.dataMode)}
        </Panel>
      </View>
    </WorkspaceScreen>
  );
}
