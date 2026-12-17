// Port of src/features/users/Users.tsx.
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { useResource } from '../../app/useResource';
import { PageHeading } from '../../components/shared';
import { WorkspaceScreen } from '../../components/Layout';
import { Avatar, Button, IconButton } from '../../components/ui';
import { DataTable } from '../../components/data/DataTable';
import type { TableColumn, TableFilter } from '../../components/data/DataTable';
import { can } from '../../core/model';
import type { User } from '../../core/model';
import { formatDate } from '../../format';
import { W, font } from '../../theme';
import { UserForm } from './UserForm';
import { DeleteDialog } from './DeleteDialog';

/**
 * `.tag`: inline-flex, centred, 1px border, radius 6, padding 4px 8px, 11px, 600, nowrap, muted on surface-alt.
 * Also used by the activity log and the read-only badge.
 */
export function Tag({ label }: { label: string }) {
  const c = useColors();
  return (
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
      <Text numberOfLines={1} style={{ ...font(11), fontWeight: W[600], color: c.muted }}>
        {label}
      </Text>
    </View>
  );
}
export const tagContent = (label: string) => ({
  parts: [{ box: 18 }, { spec: { text: label, fontSize: 11, fontWeight: W[600] }, wrap: 'nowrap' as const }],
});

export function Users() {
  const { data, t, locale, identity } = useWorkspace();
  const c = useColors();
  const writable = can(identity, 'users:write');
  const loader = useCallback(() => data.listUsers(), [data]);
  const resource = useResource(loader);
  const [dialog, setDialog] = useState<{ kind: 'form'; user: User | null } | { kind: 'delete'; user: User } | null>(null);
  const saved = () => {
    setDialog(null);
    resource.reload();
  };
  const columns: TableColumn<User>[] = [
    {
      id: 'name',
      label: t('name'),
      required: true,
      sortValue: (user) => user.name,
      exportValue: (user) => user.name,
      // `.user-cell`: row, centred, gap 10; `strong` 650
      cell: (user) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' }}>
          <Avatar name={user.name} />
          <Text style={{ ...font(13), fontWeight: W[650], color: c.text, flexShrink: 1 }}>{user.name}</Text>
        </View>
      ),
      content: (user) => ({
        gap: 10,
        parts: [{ box: 38 }, { spec: { text: user.name, fontSize: 13, fontWeight: W[650] }, wrap: 'words' }],
      }),
    },
    {
      id: 'email',
      label: t('email'),
      sortValue: (user) => user.email,
      exportValue: (user) => user.email,
      // `.gad-email`: inline-block, overflow-wrap anywhere, muted, 12px
      cell: (user) => <Text style={{ ...font(12), color: c.muted }}>{user.email}</Text>,
      content: (user) => ({ parts: [{ spec: { text: user.email, fontSize: 12, fontWeight: W[400] }, wrap: 'anywhere' }] }),
    },
    {
      id: 'role',
      label: t('role'),
      sortValue: (user) => t(user.role),
      exportValue: (user) => user.role,
      cell: (user) => <Tag label={t(user.role)} />,
      content: (user) => tagContent(t(user.role)),
    },
    {
      id: 'status',
      label: t('status'),
      sortValue: (user) => t(user.status),
      exportValue: (user) => user.status,
      // `.status`: inline-flex, gap 6, centred, radius 99, 11px, 650, padding 5px 9px, nowrap; the <i> dot 7 x 7 in currentColor;
      // active: green on green-soft, otherwise muted on surface-alt
      cell: (user) => {
        const fg = user.status === 'active' ? c.green : c.muted;
        return (
          <View
            style={{
              flexDirection: 'row',
              gap: 6,
              alignItems: 'center',
              alignSelf: 'flex-start',
              borderRadius: 99,
              paddingVertical: 5,
              paddingHorizontal: 9,
              backgroundColor: user.status === 'active' ? c.greenSoft : c.surfaceAlt,
            }}
          >
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: fg }} />
            <Text numberOfLines={1} style={{ ...font(11), fontWeight: W[650], color: fg }}>
              {t(user.status)}
            </Text>
          </View>
        );
      },
      content: (user) => ({
        parts: [{ box: 18 + 7 + 6 }, { spec: { text: t(user.status), fontSize: 11, fontWeight: W[650] }, wrap: 'nowrap' }],
      }),
    },
    {
      id: 'joined',
      label: t('joined'),
      sortValue: (user) => Date.parse(user.createdAt),
      exportValue: (user) => user.createdAt,
      // `.muted.nowrap`
      cell: (user) => (
        <Text numberOfLines={1} style={{ ...font(13), color: c.muted }}>
          {formatDate(locale, new Date(user.createdAt))}
        </Text>
      ),
      content: (user) => ({
        parts: [{ spec: { text: formatDate(locale, new Date(user.createdAt)), fontSize: 13, fontWeight: W[400] }, wrap: 'nowrap' }],
      }),
    },
  ];
  if (writable)
    columns.push({
      id: 'actions',
      label: t('actions'),
      required: true,
      // `.row-actions`: row, centred, gap 3; `.row-actions .icon-button` 32 x 32, svg 15px; the delete one is `.destructive`
      cell: (user) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <IconButton
            label={`${t('edit')} ${user.name}`}
            icon="edit2"
            size={32}
            iconSize={15}
            onPress={() => setDialog({ kind: 'form', user })}
          />
          <IconButton
            label={`${t('delete')} ${user.name}`}
            icon="trash2"
            size={32}
            iconSize={15}
            onPress={() => setDialog({ kind: 'delete', user })}
          />
        </View>
      ),
      content: () => ({ parts: [{ box: 32 + 3 + 32 }] }),
    });
  const filters: TableFilter<User>[] = [
    {
      id: 'role',
      label: t('role'),
      value: (user) => user.role,
      options: [
        { value: 'all', label: t('allRoles') },
        { value: 'admin', label: t('admin') },
        { value: 'viewer', label: t('viewer') },
      ],
    },
    {
      id: 'status',
      label: t('status'),
      value: (user) => user.status,
      options: [
        { value: 'all', label: t('allStatuses') },
        { value: 'active', label: t('active') },
        { value: 'inactive', label: t('inactive') },
      ],
    },
  ];
  return (
    <WorkspaceScreen
      overlay={
        dialog?.kind === 'form' && writable ? (
          <UserForm user={dialog.user} onClose={() => setDialog(null)} onSaved={saved} />
        ) : dialog?.kind === 'delete' && writable ? (
          <DeleteDialog user={dialog.user} onClose={() => setDialog(null)} onSaved={saved} />
        ) : null
      }
    >
      <PageHeading
        title={t('users')}
        action={
          writable ? (
            <Button variant="primary" label={t('addUser')} icon="plus" onPress={() => setDialog({ kind: 'form', user: null })} />
          ) : (
            <Tag label={t('readOnly')} />
          )
        }
      />
      <DataTable
        rows={resource.data ?? []}
        rowId={(user) => user.id}
        rowLabel={(user) => user.name}
        columns={columns}
        filters={filters}
        searchValues={(user) => [user.name, user.email]}
        searchLabel={t('search')}
        emptyTitle={t('noUsers')}
        emptyDescription={t('noUsersDesc')}
        initialSort="name"
        filename="users.csv"
        loading={resource.loading}
        error={resource.error}
        retry={resource.reload}
      />
    </WorkspaceScreen>
  );
}
