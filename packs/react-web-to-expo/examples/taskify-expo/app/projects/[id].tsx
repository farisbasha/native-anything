// Port of src/pages/ProjectDetail.tsx (route "/projects/:id").
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Calendar, CheckSquare, Edit3, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ProjectForm } from '../../src/components/projects';
import { TaskCard, TaskDetailModal, TaskFiltersBar, TaskForm } from '../../src/components/tasks';
import { Screen } from '../../src/screen';
import { useAppStore } from '../../src/store';
import { tw, type, usePalette } from '../../src/theme';
import type { Task } from '../../src/types';
import { Button, ButtonText, EmptyState, Icon, ProgressBar, T, TagBadge } from '../../src/ui';
import { formatDate } from '../../src/utils/formatDate';
import { filterAndSortTasks, getProjectProgress } from '../../src/utils/taskUtils';

const STATUS_COLUMNS = [
  { key: 'todo' as const, label: 'To Do' },
  { key: 'in_progress' as const, label: 'In Progress' },
  { key: 'in_review' as const, label: 'In Review' },
  { key: 'done' as const, label: 'Done' },
];

/** A stat box of the project header: rounded-lg p-3, label text-[10px] uppercase tracking-wide (0.025em = 0.25), value text-lg bold. */
function Stat({
  label,
  value,
  bg,
  labelFg,
  valueFg,
}: {
  label: string;
  value: React.ReactNode;
  bg: string;
  labelFg: string;
  valueFg: string;
}) {
  return (
    <View style={{ flex: 1, borderRadius: 8, backgroundColor: bg, padding: 12 }}>
      <T style={[type.xs10, { textTransform: 'uppercase', letterSpacing: 0.25, color: labelFg }]}>{label}</T>
      <T style={[type.lg, { fontWeight: '700', color: valueFg }]}>{value}</T>
    </View>
  );
}

export default function ProjectDetail() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const filters = useAppStore((s) => s.filters);

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'board' | 'list'>('list');

  const project = projects.find((pr) => pr.id === id);

  if (!project) {
    // The web draws this inside the layout without a Header.
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: p.page,
          alignItems: 'center',
          justifyContent: 'center',
          rowGap: 16,
        }}
      >
        <T style={{ color: p.muted }}>Project not found.</T>
        <Button label="Back to Projects" variant="outline" onPress={() => router.navigate('/projects')}>
          <Icon icon={ArrowLeft} size={16} color={p.body} />
          <ButtonText variant="outline">Back to Projects</ButtonText>
        </Button>
      </View>
    );
  }

  const projectTasks = tasks.filter((t) => t.projectId === id);
  const filteredTasks = filterAndSortTasks(projectTasks, { ...filters, projectId: id });
  const progress = getProjectProgress(projectTasks);

  return (
    <Screen
      title={project.name}
      newKind="task"
      onNew={() => setTaskFormOpen(true)}
      gap={24}
      overlay={
        <>
          <TaskForm isOpen={taskFormOpen} onClose={() => setTaskFormOpen(false)} defaultProjectId={id} />
          <TaskForm isOpen={!!editTask} onClose={() => setEditTask(null)} editTask={editTask} />
          <TaskDetailModal
            task={selectedTask}
            isOpen={!!selectedTask}
            onClose={() => setSelectedTask(null)}
            onEdit={(t) => {
              setSelectedTask(null);
              setEditTask(t);
            }}
          />
          <ProjectForm
            isOpen={projectFormOpen}
            onClose={() => setProjectFormOpen(false)}
            editProject={project}
          />
        </>
      }
    >
      {/* Back: a ghost sm button, as wide as its content */}
      <Button
        label="Back to Projects"
        variant="ghost"
        size="sm"
        style={{ alignSelf: 'flex-start' }}
        onPress={() => router.navigate('/projects')}
      >
        <Icon icon={ArrowLeft} size={16} color={p.ghost} />
        <ButtonText variant="ghost" size="sm">
          Back to Projects
        </ButtonText>
      </Button>

      {/* Project header: rounded-xl border bg-white p-6 */}
      <View
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: p.border,
          backgroundColor: p.surface,
          padding: 24,
        }}
      >
        <View style={{ marginBottom: 16, rowGap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 16 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: project.color,
              }}
            >
              <T style={[type.xl, { fontWeight: '700', color: tw.white }]}>{project.name.charAt(0)}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T accessibilityRole="header" style={[type.xl, { fontWeight: '700', color: p.heading }]}>
                {project.name}
              </T>
              {project.description ? (
                <T style={[type.sm, { marginTop: 2, color: p.muted }]}>{project.description}</T>
              ) : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
            <Button label="Edit" variant="outline" size="sm" onPress={() => setProjectFormOpen(true)}>
              <Icon icon={Edit3} size={16} color={p.body} />
              <ButtonText variant="outline" size="sm">
                Edit
              </ButtonText>
            </Button>
            <Button label="Add Task" size="sm" onPress={() => setTaskFormOpen(true)}>
              <Icon icon={Plus} size={16} color={tw.white} />
              <ButtonText size="sm">Add Task</ButtonText>
            </Button>
          </View>
        </View>

        {/* Stats: grid grid-cols-2 gap-3 mb-4 */}
        <View style={{ marginBottom: 16, rowGap: 12 }}>
          <View style={{ flexDirection: 'row', columnGap: 12 }}>
            <Stat
              label="Total Tasks"
              value={projectTasks.length}
              bg={p.statBg}
              labelFg={tw.slate400}
              valueFg={p.heading}
            />
            <Stat
              label="Completed"
              value={projectTasks.filter((t) => t.status === 'done').length}
              bg={tw.green50}
              labelFg={tw.green600}
              valueFg={tw.green700}
            />
          </View>
          <View style={{ flexDirection: 'row', columnGap: 12 }}>
            <Stat
              label="In Progress"
              value={projectTasks.filter((t) => t.status === 'in_progress').length}
              bg={tw.blue50}
              labelFg={tw.blue600}
              valueFg={tw.blue700}
            />
            <Stat
              label="Progress"
              value={`${progress}%`}
              bg={p.statBg}
              labelFg={tw.slate400}
              valueFg={p.heading}
            />
          </View>
        </View>

        <ProgressBar value={progress} color={project.color} size="md" style={{ marginBottom: 12 }} />

        {/* flex flex-wrap items-center gap-3 text-xs: the due date (icon + text node), then the tags */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
            <Icon icon={Calendar} size={14} color={p.muted} />
            <T style={[type.xs, { color: p.muted }]}>Due: {formatDate(project.dueDate)}</T>
          </View>
          {project.tags.map((tag) => (
            <TagBadge key={tag} tag={tag} />
          ))}
        </View>
      </View>

      <TaskFiltersBar />

      {/* View toggle */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={[type.sm, { color: p.muted }]}>
          {filteredTasks.length} task{filteredTasks.length !== 1 ? 's' : ''}
        </T>
        <View
          style={{
            flexDirection: 'row',
            borderRadius: 8,
            borderWidth: 1,
            borderColor: p.border,
            overflow: 'hidden',
          }}
        >
          {(['list', 'board'] as const).map((mode) => {
            const on = viewMode === mode;
            return (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityLabel={mode}
                onPress={() => setViewMode(mode)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  backgroundColor: on ? tw.indigo600 : undefined,
                }}
              >
                {/* `capitalize`: the source string with textTransform (text.07) */}
                <T
                  style={[
                    type.xs,
                    { fontWeight: '500', textTransform: 'capitalize', color: on ? tw.white : p.ghost },
                  ]}
                >
                  {mode}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          iconSize={32}
          title="No tasks found"
          description="Try adjusting your filters or add a new task to this project."
          action={
            <Button label="Add Task" onPress={() => setTaskFormOpen(true)}>
              <Icon icon={Plus} size={16} color={tw.white} />
              <ButtonText>Add Task</ButtonText>
            </Button>
          }
        />
      ) : viewMode === 'list' ? (
        <View style={{ rowGap: 12 }}>
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              project={project}
              onEdit={setEditTask}
              onView={setSelectedTask}
            />
          ))}
        </View>
      ) : (
        <View style={{ rowGap: 16 }}>
          {STATUS_COLUMNS.map(({ key, label }) => {
            const columnTasks = filteredTasks.filter((t) => t.status === key);
            return (
              <View
                key={key}
                style={{ borderRadius: 12, backgroundColor: 'rgba(241, 245, 249, 0.6)', padding: 12 }}
              >
                <View
                  style={{
                    marginBottom: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <T
                    style={[
                      type.xs,
                      { fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.3, color: p.muted },
                    ]}
                  >
                    {label}
                  </T>
                  <View
                    style={{
                      borderRadius: 9999,
                      backgroundColor: p.surface,
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                    }}
                  >
                    <T style={[type.xs10, { fontWeight: '500', color: p.muted }]}>{columnTasks.length}</T>
                  </View>
                </View>
                <View style={{ rowGap: 8 }}>
                  {columnTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      project={project}
                      onEdit={setEditTask}
                      onView={setSelectedTask}
                    />
                  ))}
                  {columnTasks.length === 0 && (
                    <T style={[type.xs, { paddingVertical: 16, textAlign: 'center', color: tw.slate400 }]}>
                      Empty
                    </T>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
