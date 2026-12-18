// Port of src/features/access/Access.tsx (the module is off by default: the route then shows the status page, App.tsx).
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { PageHeading } from '../../components/shared';
import { WorkspaceScreen } from '../../components/Layout';
import { useSurface } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { cellWidths, distribute, specsOf, useTextWidths } from '../../components/data/autoTable';
import type { CellContent } from '../../components/data/autoTable';
import { permissionList, roleCan } from '../../core/model';
import type { Permission } from '../../core/model';
import type { MessageKey } from '../../core/i18n';
import { W, font } from '../../theme';

const labels: Record<Permission, MessageKey> = {
  'dashboard:read': 'permissionDashboardRead',
  'users:read': 'permissionUsersRead',
  'users:write': 'permissionUsersWrite',
  'settings:read': 'permissionSettingsRead',
};
const roles = ['admin', 'viewer'] as const;
/** `table { min-width: 660px }`; `th, td { padding: 13px 18px }`; `th` 12px / 650 on surface-alt, muted */
const TABLE_MIN = 660;

export function AccessPage() {
  const { t } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const [width, setWidth] = useState(0);
  const th = { fontSize: 12, fontWeight: W[650] };
  const contents: CellContent[][] = useMemo(
    () => [
      [t('permission'), ...permissionList.map((p) => t(labels[p]))].map((text) => ({ parts: [{ spec: { text, ...th }, wrap: 'nowrap' }] }) as CellContent),
      ...roles.map((role) => [
        { parts: [{ spec: { text: t(role), ...th }, wrap: 'nowrap' }] } as CellContent,
        ...permissionList.map(
          (p) =>
            ({
              parts: [{ box: 18 + 11 }, { spec: { text: t(roleCan(role, p) ? 'permissionAllowed' : 'permissionDenied'), fontSize: 11, fontWeight: W[600] }, wrap: 'nowrap' }],
            }) as CellContent,
        ),
      ]),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );
  const { widths, measurer } = useTextWidths(useMemo(() => specsOf(contents.flat()), [contents]));
  const columns =
    widths && width
      ? distribute(
          contents.map((cells) => {
            const each = cells.map((cell) => cellWidths(cell, widths));
            return { min: Math.max(...each.map((w) => w.min)) + 36, max: Math.max(...each.map((w) => w.max)) + 36 };
          }),
          Math.max(width, TABLE_MIN),
        )
      : null;
  const cell = (w: number, header = false) => ({
    width: w,
    paddingVertical: 13,
    paddingHorizontal: 18,
    backgroundColor: header ? c.surfaceAlt : undefined,
    alignSelf: 'stretch' as const,
    justifyContent: 'center' as const,
  });
  const headText = (text: string) => (
    <Text numberOfLines={1} style={{ ...font(12), fontWeight: W[650], color: c.muted }}>
      {text}
    </Text>
  );
  return (
    <WorkspaceScreen>
      <PageHeading title={t('accessOverview')} description={t('accessOverviewDesc')} />
      <View style={[surface, { overflow: 'hidden' }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width - 2)}>
        {measurer}
        {columns && (
          <ScrollView horizontal nestedScrollEnabled>
            <View>
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.border }}>
                <View style={cell(columns[0], true)}>{headText(t('permission'))}</View>
                {roles.map((role, i) => (
                  <View key={role} style={cell(columns[i + 1], true)}>
                    {headText(t(role))}
                  </View>
                ))}
              </View>
              {permissionList.map((permission, index) => (
                <View
                  key={permission}
                  style={{
                    flexDirection: 'row',
                    borderBottomWidth: index === permissionList.length - 1 ? 0 : 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <View style={cell(columns[0], true)}>{headText(t(labels[permission]))}</View>
                  {roles.map((role, i) => {
                    const allowed = roleCan(role, permission);
                    return (
                      <View key={role} style={cell(columns[i + 1])}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            alignSelf: 'flex-start',
                            borderWidth: 1,
                            borderColor: c.border,
                            borderRadius: 6,
                            paddingVertical: 4,
                            paddingHorizontal: 8,
                            backgroundColor: c.surfaceAlt,
                          }}
                        >
                          <Icon name={allowed ? 'check' : 'minus'} size={11} color={c.muted} hidden />
                          <Text numberOfLines={1} style={{ ...font(11), fontWeight: W[600], color: c.muted }}>
                            {t(allowed ? 'permissionAllowed' : 'permissionDenied')}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </WorkspaceScreen>
  );
}
