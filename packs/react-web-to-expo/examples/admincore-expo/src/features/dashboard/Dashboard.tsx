// Port of src/features/dashboard/Dashboard.tsx (global.css, widgets.css and charts.css at the phone width).
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { preferenceStorage } from '../../app/storage';
import { config, useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { useModuleScope } from '../../app/useModuleScope';
import { accessibleModules, modules } from '../../core/modules/registry';
import { useResource } from '../../app/useResource';
import { Empty, Failure, Loading, PageHeading } from '../../components/shared';
import { WorkspaceScreen } from '../../components/Layout';
import { Button, H2, useSurface } from '../../components/ui';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import { summarizeUsers } from '../../core/analytics';
import {
  layoutStorageKey,
  readWidgetLayout,
  saveWidgetLayout,
  visibleWidgets,
  widgetCatalog,
} from '../../core/widgets/layout';
import type { WidgetId, WidgetLayout } from '../../core/widgets/layout';
import { formatDateTime, formatNumber } from '../../format';
import { W, font } from '../../theme';
import { JoinedAccountsChart, UserRolesChart } from './DashboardCharts';
import { WidgetEditor } from './WidgetEditor';

export function Dashboard() {
  const { identity, providerMode } = useWorkspace();
  if (!identity) return null;
  const storageKey = layoutStorageKey(providerMode, identity.id, config.name, config.apiBasePath);
  // Remount for a different account/provider so drafts cannot leak across sessions.
  return <DashboardWorkspace key={storageKey} storageKey={storageKey} />;
}

/**
 * `.dashboard-widget-grid`: 8 equal columns, gap 10 (phone), items at the start of their row. At the phone width a stat card
 * spans 4 columns (two per row) and every chart and the activity panel the whole row. Drawn as a wrapping row whose items
 * take the span's share of the measured width: span x column + (span - 1) x gap.
 */
const GAP = 10;
const SPAN: Record<'stat' | 'wide' | 'narrow' | 'full', number> = { stat: 4, wide: 8, narrow: 8, full: 8 };

function DashboardWorkspace({ storageKey }: { storageKey: string }) {
  const { t, locale, identity, data } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const router = useRouter();
  const visible = accessibleModules(modules, useModuleScope());
  const usersModule = visible.find((module) => module.id === 'users');
  const activityModule = visible.find((module) => module.id === 'activity');
  const [saved, setSaved] = useState(() => readWidgetLayout(preferenceStorage, storageKey));
  const [draft, setDraft] = useState<WidgetLayout | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const loader = useCallback(async () => {
    const [users, activity] = await Promise.all([data.listUsers(), data.listActivity()]);
    return { users, activity };
  }, [data]);
  const resource = useResource(loader);
  const counts = resource.data;
  const number = (n: number) => formatNumber(locale, n);
  const summary = summarizeUsers(counts?.users ?? []);
  const layout = draft ?? saved;
  const displayed = visibleWidgets(layout);
  function finish() {
    setDraft(null);
    setSaveFailed(false);
  }
  function save() {
    if (!draft) return;
    if (!saveWidgetLayout(preferenceStorage, storageKey, draft)) {
      setSaveFailed(true);
      return;
    }
    setSaved(draft);
    finish();
  }
  // `.stat`: surface, padding 13 (phone), grid gap 14. `.stat-top`: row, centred, space-between, gap 7, muted, 12px, 550.
  // `.stat-icon`: 29 x 29 (phone), radius 10, the icon at 16px; blue/purple: accent-soft and accent-text, green, neutral.
  // `.stat > strong`: 25px (phone), line-height 1.25, letter-spacing -0.04em, tabular figures.
  const card = (
    label: 'totalUsers' | 'activeUsers' | 'inactiveUsers' | 'administrators',
    value: number,
    icon: IconName,
    kind: 'blue' | 'green' | 'neutral' | 'purple',
  ) => {
    const tone =
      kind === 'green'
        ? { bg: c.greenSoft, fg: c.green }
        : kind === 'neutral'
          ? { bg: c.surfaceAlt, fg: c.muted }
          : { bg: c.accentSoft, fg: c.accentText };
    return (
      <View style={[surface, { padding: 13, gap: 14 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 }}>
          <Text style={{ ...font(12), fontWeight: W[550], color: c.muted, flexShrink: 1 }}>{t(label)}</Text>
          <View
            style={{ width: 29, height: 29, borderRadius: 10, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
          >
            <Icon name={icon} size={16} color={tone.fg} hidden />
          </View>
        </View>
        <Text
          style={{ ...font(25, 1.25), letterSpacing: 25 * -0.04, fontWeight: W[700], color: c.text, fontVariant: ['tabular-nums'] }}
        >
          {number(value)}
        </Text>
      </View>
    );
  };
  const views: Record<WidgetId, ReactNode> = {
    total: card('totalUsers', summary.total, 'users', 'blue'),
    active: card('activeUsers', summary.active, 'userCheck', 'green'),
    inactive: card('inactiveUsers', summary.inactive, 'userX', 'neutral'),
    administrators: card('administrators', summary.administrators, 'shield', 'purple'),
    joined: <JoinedAccountsChart users={counts?.users ?? []} />,
    roles: <UserRolesChart administrators={summary.administrators} viewers={summary.viewers} />,
    activity: (
      // `.surface.panel.activity-panel`; `.module-panel-heading`: row, centred, space-between, wrap, gap 10, margin-bottom 20
      <View style={[surface, { padding: 17 }]}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}
        >
          <H2 style={{ flexShrink: 1 }}>{t('recentActivity')}</H2>
          {activityModule && (
            <Button small link label={t('viewAllActivity')} onPress={() => router.push(activityModule.path as never)} />
          )}
        </View>
        {counts?.activity.length ? (
          <View>
            {counts.activity.slice(0, 5).map((item, index, list) => (
              // `.activity`: row, centred, gap 12, padding 13px 0, bottom border except the last
              <View
                key={item.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 13,
                  borderBottomWidth: index === list.length - 1 ? 0 : 1,
                  borderBottomColor: c.border,
                }}
              >
                {/* `.activity-icon`: 34 x 34, radius 9, surface-alt, muted; the icon at 1em (14) */}
                <View
                  style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                >
                  <Icon name="activity" size={14} color={c.muted} hidden />
                </View>
                {/* div: grid, gap 3; strong 13px "Created · <bdi>name</bdi>" (one run, text.02 / text.12); small 11px muted */}
                <View style={{ gap: 3, minWidth: 0, flexShrink: 1 }}>
                  <Text style={{ ...font(13), fontWeight: W[700], color: c.text }}>
                    {t(item.action)}
                    {' · '}
                    <Text>{item.subject}</Text>
                  </Text>
                  <Text style={{ ...font(11), color: c.muted }}>{formatDateTime(locale, new Date(item.at))}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Empty title={t('noActivity')} />
        )}
      </View>
    ),
  };
  const colWidth = gridWidth ? (gridWidth - 7 * GAP) / 8 : 0;
  const spanWidth = (span: number) => (gridWidth ? span * colWidth + (span - 1) * GAP : '100%');
  return (
    <WorkspaceScreen>
      <PageHeading
        title={
          <>
            {t('welcome')}
            {locale === 'ar' ? '، ' : ', '}
            <Text>{identity?.name.split(' ')[0] ?? ''}</Text>
          </>
        }
        action={
          // `.dashboard-actions`: row, centred, gap 6 (phone), wrap
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 1 }}>
            {usersModule && (
              <Button link label={t('viewUsers')} iconAfter="arrowUpRight" onPress={() => router.push(usersModule.path as never)} />
            )}
            <Button
              label={t('customizeDashboard')}
              icon="sliders"
              iconHidden
              expanded={draft !== null}
              onPress={() => {
                if (draft) finish();
                else {
                  setDraft(saved);
                  setSaveFailed(false);
                }
              }}
            />
          </View>
        }
      />
      {draft && <WidgetEditor layout={draft} onChange={setDraft} onSave={save} onCancel={finish} saveFailed={saveFailed} />}
      {resource.error !== null ? (
        <Failure error={resource.error} retry={resource.reload} />
      ) : resource.loading || !counts ? (
        <Loading />
      ) : displayed.length === 0 ? (
        <View style={[surface, { padding: 17 }]}>
          <Empty title={t('noVisibleWidgets')} description={t('noVisibleWidgetsDesc')} />
        </View>
      ) : (
        <View
          onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: GAP }}
        >
          {displayed.map((id) => {
            const widget = widgetCatalog.find((item) => item.id === id)!;
            return (
              <View key={id} style={{ width: spanWidth(SPAN[widget.span]), minWidth: 0 }}>
                {draft && (
                  // `.widget-drag-strip`: row, centred, space-between, gap 6, padding 6px 9px, margin-bottom 6, 1px dashed
                  // border, radius 8, muted, 11px. The handle (30 x 30, radius 5, accent-text, FiMove at 1em) starts an HTML
                  // drag; there is no drag here (PORT-LOG.md): the arrows of the editor reorder.
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      paddingVertical: 6,
                      paddingHorizontal: 9,
                      marginBottom: 6,
                      borderWidth: 1,
                      borderStyle: 'dashed',
                      borderColor: c.border,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ ...font(11), color: c.muted, flexShrink: 1 }}>{t(widget.title)}</Text>
                    <View style={{ width: 30, height: 30, borderRadius: 5, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="move" size={11} color={c.accentText} hidden />
                    </View>
                  </View>
                )}
                {views[id]}
              </View>
            );
          })}
        </View>
      )}
    </WorkspaceScreen>
  );
}
