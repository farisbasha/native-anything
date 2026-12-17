// Port of src/pages/Analytics.tsx (route "/analytics").
import { View } from 'react-native';
import { Screen } from '../src/screen';
import { useAppStore } from '../src/store';
import { tw, type, usePalette } from '../src/theme';
import type { Priority, TaskStatus } from '../src/types';
import { PriorityBadge, ProgressBar, T } from '../src/ui';
import { getProjectProgress, isOverdue } from '../src/utils/taskUtils';

const PRIORITY_KEYS: Priority[] = ['critical', 'high', 'medium', 'low'];
const PRIORITY_COLORS: Record<Priority, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#94a3b8',
};
const STATUS_KEYS: { key: TaskStatus; label: string; color: string }[] = [
  { key: 'todo', label: 'To Do', color: '#94a3b8' },
  { key: 'in_progress', label: 'In Progress', color: '#3b82f6' },
  { key: 'in_review', label: 'In Review', color: '#8b5cf6' },
  { key: 'done', label: 'Done', color: '#10b981' },
];

/** `{count} <span class="text-xs text-slate-400">({pct}%)</span>`: one inline run (text.02). */
function CountRun({ count, pct }: { count: number; pct: number }) {
  const p = usePalette();
  return (
    <T style={[type.sm, { fontWeight: '500', color: p.heading }]}>
      {count} <T style={[type.xs, { fontWeight: '500', color: tw.slate400 }]}>({pct}%)</T>
    </T>
  );
}

/** rounded-xl border bg-white p-6, h3 mb-5 text-sm semibold, rows space-y-4. */
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={{
        borderRadius: 12,
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: p.surface,
        padding: 24,
      }}
    >
      <T
        accessibilityRole="header"
        style={[type.sm, { marginBottom: 20, fontWeight: '600', color: p.heading }]}
      >
        {title}
      </T>
      <View style={{ rowGap: 16 }}>{children}</View>
    </View>
  );
}

export default function Analytics() {
  const p = usePalette();
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);

  const totalTasks = tasks.length;
  const completionRate =
    totalTasks === 0 ? 0 : Math.round((tasks.filter((t) => t.status === 'done').length / totalTasks) * 100);
  const overdueCount = tasks.filter((t) => isOverdue(t.dueDate) && t.status !== 'done').length;

  const cards = [
    { label: 'Total Tasks', value: totalTasks, color: tw.indigo600 },
    { label: 'Completion Rate', value: `${completionRate}%`, color: tw.green600 },
    { label: 'Total Projects', value: projects.length, color: tw.blue600 },
    { label: 'Overdue', value: overdueCount, color: tw.red600 },
  ];

  return (
    <Screen title="Analytics" gap={32}>
      {/* Overview cards: grid grid-cols-2 gap-4; p-5, value mt-2 text-3xl bold */}
      <View style={{ rowGap: 16 }}>
        {[cards.slice(0, 2), cards.slice(2)].map((row) => (
          <View key={row[0].label} style={{ flexDirection: 'row', columnGap: 16 }}>
            {row.map((item) => (
              <View
                key={item.label}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: p.border,
                  backgroundColor: p.surface,
                  padding: 20,
                }}
              >
                <T style={[type.sm, { color: p.muted }]}>{item.label}</T>
                <T style={[type.x3, { marginTop: 8, fontWeight: '700', color: item.color }]}>{item.value}</T>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* grid gap-6: one column at phone width */}
      <View style={{ rowGap: 24 }}>
        <Panel title="Tasks by Status">
          {STATUS_KEYS.map(({ key, label, color }) => {
            const count = tasks.filter((t) => t.status === key).length;
            const pct = totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100);
            return (
              <View key={key}>
                <View
                  style={{
                    marginBottom: 6,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <T style={[type.sm, { color: p.body }]}>{label}</T>
                  <CountRun count={count} pct={pct} />
                </View>
                <ProgressBar value={pct} color={color} />
              </View>
            );
          })}
        </Panel>

        <Panel title="Tasks by Priority">
          {PRIORITY_KEYS.map((priority) => {
            const count = tasks.filter((t) => t.priority === priority).length;
            const pct = totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100);
            return (
              <View key={priority}>
                <View
                  style={{
                    marginBottom: 6,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <PriorityBadge priority={priority} />
                  <CountRun count={count} pct={pct} />
                </View>
                <ProgressBar value={pct} color={PRIORITY_COLORS[priority]} />
              </View>
            );
          })}
        </Panel>
      </View>

      {/* Project progress table: header px-6 py-4 border-b; rows px-6 py-4 divide-y */}
      <View style={{ borderRadius: 12, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface }}>
        <View
          style={{
            borderBottomWidth: 1,
            borderBottomColor: p.divider,
            paddingHorizontal: 24,
            paddingVertical: 16,
          }}
        >
          <T accessibilityRole="header" style={[type.sm, { fontWeight: '600', color: p.heading }]}>
            Project Progress
          </T>
        </View>
        {projects.length === 0 ? (
          <T style={[type.sm, { paddingVertical: 48, textAlign: 'center', color: tw.slate400 }]}>
            No projects created yet.
          </T>
        ) : (
          <View>
            {projects.map((project, i) => {
              const projectTasks = tasks.filter((t) => t.projectId === project.id);
              const done = projectTasks.filter((t) => t.status === 'done').length;
              const progress = getProjectProgress(projectTasks);
              const overdue = projectTasks.filter((t) => isOverdue(t.dueDate) && t.status !== 'done').length;
              return (
                <View
                  key={project.id}
                  style={{
                    paddingHorizontal: 24,
                    paddingVertical: 16,
                    ...(i > 0 ? { borderTopWidth: 1, borderTopColor: p.divider } : null),
                  }}
                >
                  <View
                    style={{
                      marginBottom: 8,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      columnGap: 16,
                    }}
                  >
                    <View
                      style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12, flexShrink: 1 }}
                    >
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: project.color,
                        }}
                      >
                        <T style={[type.xs, { fontWeight: '700', color: tw.white }]}>
                          {project.name.charAt(0)}
                        </T>
                      </View>
                      <View style={{ flexShrink: 1 }}>
                        <T style={[type.sm, { fontWeight: '500', color: p.heading }]}>{project.name}</T>
                        <T style={[type.xs, { color: tw.slate400 }]}>
                          {done}/{projectTasks.length} tasks done{overdue > 0 && ` · ${overdue} overdue`}
                        </T>
                      </View>
                    </View>
                    <T style={[type.sm, { fontWeight: '600', color: p.body }]}>{progress}%</T>
                  </View>
                  <ProgressBar value={progress} color={project.color} />
                </View>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}
