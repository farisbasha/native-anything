// Port of src/components/shared.tsx (PageHeading, Empty, Loading, Failure, Modal) and the StatusPage of App.tsx.
import { ScrollView, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { useWorkspace } from '../app/context';
import { useColors } from '../app/branding';
import { errorKey } from '../core/i18n';
import { SCRIM, W, font } from '../theme';
import { Icon } from './Icon';
import { Button, IconButton, useSurface } from './ui';

/**
 * `.page-heading`: flex, wrap, space-between, gap 16, margin-bottom 22; at the phone width `align-items: flex-start`.
 * `h1`: clamp(23px, 2.7vw, 31px) = 23 at 384 dp (layout.02), line-height 1.2, letter-spacing -0.035em (-0.805, text.08), 700.
 * `.page-heading p`: muted, margin-top 7, 14px. The title can hold runs (the dashboard's "Welcome back, <bdi>Alex</bdi>": text.02).
 * Both flex items shrink as CSS items do (flex-shrink 1), so an action group wider than the line wraps inside itself.
 */
export function PageHeading({ title, description, action }: { title: ReactNode; description?: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 16,
        marginBottom: 22,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font(23, 1.2), letterSpacing: 23 * -0.035, fontWeight: W[700], color: c.text }}
        >
          {title}
        </Text>
        {description ? <Text style={{ ...font(14), color: c.muted, marginTop: 7 }}>{description}</Text> : null}
      </View>
      {action}
    </View>
  );
}

/** `.empty`: column, centred, text-align center, gap 12, padding 45px 20px, muted; FiInbox size 28 (no aria-hidden). */
export function Empty({ title, description }: { title: string; description?: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 45, paddingHorizontal: 20 }}>
      <Icon name="inbox" size={28} color={c.muted} />
      <Text style={{ ...font(14), fontWeight: W[700], color: c.text, textAlign: 'center' }}>{title}</Text>
      {description ? <Text style={{ ...font(14), color: c.muted, textAlign: 'center' }}>{description}</Text> : null}
    </View>
  );
}

/** `.loading` (role="status"): the `.spinner` ring (22 x 22, 2px border, accent top) and "Loading…". The spin is not ported (determinism.04). */
export function Loading() {
  const { t } = useWorkspace();
  const c = useColors();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 45, paddingHorizontal: 20 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 2,
          borderColor: c.border,
          borderTopColor: c.accent,
        }}
      />
      <Text style={{ ...font(14), color: c.muted, textAlign: 'center' }}>{t('loading')}</Text>
    </View>
  );
}

/**
 * `.failure` (role="alert"): flex, centred, gap 10, wrap, red-soft background, red text, 1px border, padding 13px 16px, radius 9,
 * margin 12. FiAlertCircle at 1em (14), the message in a span, and a small secondary "Retry" when there is a retry.
 */
export function Failure({ error, retry, message }: { error?: unknown; retry?: () => void; message?: string }) {
  const { t } = useWorkspace();
  const c = useColors();
  return (
    <View
      accessibilityLiveRegion="assertive"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        backgroundColor: c.redSoft,
        borderWidth: 1,
        borderColor: c.border,
        paddingVertical: 13,
        paddingHorizontal: 16,
        borderRadius: 9,
        margin: 12,
      }}
    >
      {message === undefined && <Icon name="alertCircle" size={14} color={c.red} />}
      <Text style={{ ...font(14), color: c.red, flexShrink: 1 }}>{message ?? t(errorKey(error))}</Text>
      {retry && <Button small label={t('retry')} onPress={retry} />}
    </View>
  );
}

/**
 * shared.tsx Modal: a <dialog> opened with showModal(). Drawn as an overlay in the same screen, not a React Native Modal
 * (routing.md: a Modal is a separate window and hides the page behind it from the check), centred with flex over the app area
 * (stack.09). `.modal`: width min(490px, 100% - 24px), max-height calc(100% - 24px), padding 23, 1px border, radius 15,
 * surface; `::backdrop` #0009. The body scrolls when it is taller (form.11). `.modal-header`: row, centred, space-between,
 * gap 10, margin-bottom 18; `h2` 20px (line-height 1.4, 650); the close button is an icon button named "Cancel".
 */
export function Dialog({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const { t } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: SCRIM,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        zIndex: 20,
      }}
    >
      <View
        accessibilityViewIsModal
        style={[surface, { width: '100%', maxWidth: 490, maxHeight: '100%', borderRadius: 15 }]}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ padding: 23 }}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 18 }}
          >
            <Text accessibilityRole="header" style={{ ...font(20, 1.4), fontWeight: W[650], color: c.text, flexShrink: 1 }}>
              {title}
            </Text>
            <IconButton label={t('cancel')} icon="x" onPress={onClose} disabled={busy} />
          </View>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

/**
 * `.modal-actions`: flex, justify-content flex-end, gap 8, margin-block-start 10. `collapse` is the margin that the block flow
 * of the delete dialog collapses into the 15 above it (CSS margin collapsing: React Native has none).
 */
export function ModalActions({ children, collapsed = false }: { children: ReactNode; collapsed?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: collapsed ? 0 : 10 }}>{children}</View>
  );
}

/** App.tsx StatusPage: `.surface.status-page` (`.empty` box, min-height 360) with FiAlertTriangle 32, h1, p and a link home. */
export function StatusPage({ titleKey, descKey, home }: { titleKey: 'pageMissing' | 'accessDenied' | 'noModules'; descKey: 'missingDesc' | 'accessDesc' | 'noModulesDesc'; home: (() => void) | null }) {
  const { t } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  return (
    <View
      style={[
        surface,
        { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 45, paddingHorizontal: 20, minHeight: 360 },
      ]}
    >
      <Icon name="alertTriangle" size={32} color={c.muted} hidden />
      <Text
        accessibilityRole="header"
        style={{ ...font(23, 1.2), letterSpacing: 23 * -0.035, fontWeight: W[700], color: c.text, textAlign: 'center' }}
      >
        {t(titleKey)}
      </Text>
      <Text style={{ ...font(14), color: c.muted, textAlign: 'center' }}>{t(descKey)}</Text>
      {home && <Button link variant="primary" label={t('workspaceHome')} onPress={home} />}
    </View>
  );
}
