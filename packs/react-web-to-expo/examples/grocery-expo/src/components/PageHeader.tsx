// Port of src/components/PageHeader.jsx: `.page-header.orbid-hero-band` at <= 720 px (padding 24 18, radius 14).
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../store';
import { BASE, font } from '../theme';

/** The CSS gradient line of `linear-gradient(<angle>deg, ...)` as start and end points in the unit box. */
function direction(angle: number) {
  const rad = (angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  return { start: { x: 0.5 - dx / 2, y: 0.5 - dy / 2 }, end: { x: 0.5 + dx / 2, y: 0.5 + dy / 2 } };
}

/** `renderEditorialTitle`: the last word in the italic serif, as a nested span of the same Text (text.02). */
function EditorialTitle({ title }: { title: string }) {
  const idx = title.lastIndexOf(' ');
  if (idx === -1) return <>{title}</>;
  return (
    <>
      {title.slice(0, idx)}{' '}
      <Text style={{ fontStyle: 'italic', fontWeight: '400' }}>{title.slice(idx + 1)}</Text>
    </>
  );
}

export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: string; actions?: ReactNode; icon?: string }) {
  const t = useTheme();
  const { start, end } = direction(t.heroAngle);
  return (
    <LinearGradient
      colors={t.heroColors}
      locations={t.heroStops}
      start={start}
      end={end}
      style={{
        borderRadius: 14,
        borderWidth: 1,
        borderColor: t.heroBorder,
        overflow: 'hidden',
        paddingVertical: 24,
        paddingHorizontal: 18,
        // `.page-header`: flex, wrap, align-items flex-end, space-between, gap 20
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 20,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        {/* `.page-title`: flex, centred, gap 14; serif clamp(32px, 4vw, 48px) = 32 at 384 dp (layout.02), line-height 1.02 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 14 }}>
          {icon ? (
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: t.pageIconBg,
                borderWidth: 1,
                borderColor: t.pageIconBorder,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                shadowColor: '#0b0b0d',
                shadowOpacity: 0.08,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 4 },
                elevation: 2,
              }}
            >
              <Text style={[font(16, 700, 1.02), { color: t.pageIconFg }]}>{icon}</Text>
            </View>
          ) : null}
          <Text accessibilityRole="header" style={[font(32, 400, 1.02, { serif: true, em: -0.025 }), { color: t.pageTitle, flexShrink: 1 }]}>
            <EditorialTitle title={title} />
          </Text>
        </View>
        {subtitle ? <Text style={[font(BASE), { color: t.pageSubtitle, marginTop: 10, maxWidth: 640 }]}>{subtitle}</Text> : null}
      </View>
      {/* `.page-actions`: flex, gap 10, wrap, centred */}
      {actions ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', flexShrink: 1 }}>{actions}</View> : null}
    </LinearGradient>
  );
}
