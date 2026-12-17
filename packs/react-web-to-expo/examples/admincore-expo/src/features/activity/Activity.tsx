// Port of src/features/activity/Activity.tsx.
import { useCallback } from 'react';
import { Text } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { useResource } from '../../app/useResource';
import { PageHeading } from '../../components/shared';
import { WorkspaceScreen } from '../../components/Layout';
import { Button } from '../../components/ui';
import { DataTable } from '../../components/data/DataTable';
import type { TableColumn, TableFilter } from '../../components/data/DataTable';
import type { Activity } from '../../core/model';
import { formatDateTime } from '../../format';
import { W, font } from '../../theme';
import { Tag, tagContent } from '../users/Users';

export function ActivityPage() {
  const { data, t, locale } = useWorkspace();
  const c = useColors();
  const loader = useCallback(() => data.listActivity(), [data]);
  const resource = useResource(loader);
  const date = (at: string) => formatDateTime(locale, new Date(at));
  const columns: TableColumn<Activity>[] = [
    {
      id: 'subject',
      label: t('activitySubject'),
      required: true,
      sortValue: (row) => row.subject,
      exportValue: (row) => row.subject,
      // <strong><bdi>: bold, 13px
      cell: (row) => <Text style={{ ...font(13), fontWeight: W[700], color: c.text }}>{row.subject}</Text>,
      content: (row) => ({ parts: [{ spec: { text: row.subject, fontSize: 13, fontWeight: W[700] }, wrap: 'words' }] }),
    },
    {
      id: 'action',
      label: t('activityAction'),
      sortValue: (row) => t(row.action),
      exportValue: (row) => row.action,
      cell: (row) => <Tag label={t(row.action)} />,
      content: (row) => tagContent(t(row.action)),
    },
    {
      id: 'at',
      label: t('activityTime'),
      sortValue: (row) => Date.parse(row.at),
      exportValue: (row) => row.at,
      cell: (row) => (
        <Text numberOfLines={1} style={{ ...font(13), color: c.muted }}>
          {date(row.at)}
        </Text>
      ),
      content: (row) => ({ parts: [{ spec: { text: date(row.at), fontSize: 13, fontWeight: W[400] }, wrap: 'nowrap' }] }),
    },
  ];
  const filters: TableFilter<Activity>[] = [
    {
      id: 'action',
      label: t('activityAction'),
      value: (row) => row.action,
      options: [
        { value: 'all', label: t('allActivityActions') },
        ...(['created', 'updated', 'deleted'] as const).map((action) => ({ value: action, label: t(action) })),
      ],
    },
  ];
  return (
    <WorkspaceScreen>
      <PageHeading
        title={t('activityLog')}
        action={
          <Button
            label={t('refreshActivity')}
            icon="refreshCw"
            iconHidden
            disabled={resource.loading}
            onPress={resource.reload}
          />
        }
      />
      <DataTable
        rows={resource.data ?? []}
        rowId={(row) => row.id}
        rowLabel={(row) => row.subject}
        columns={columns}
        filters={filters}
        searchValues={(row) => [row.subject, t(row.action)]}
        searchLabel={t('searchActivity')}
        emptyTitle={t('noActivity')}
        initialSort="at"
        initialDirection="desc"
        filename="activity.csv"
        loading={resource.loading}
        error={resource.error}
        retry={resource.reload}
      />
    </WorkspaceScreen>
  );
}
