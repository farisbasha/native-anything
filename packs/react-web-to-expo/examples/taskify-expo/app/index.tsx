// Port of src/pages/Dashboard.tsx (route "/").
import { addDays, isWithinInterval, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { AlertCircle, CheckSquare, Clock, Plus, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TaskCard, TaskDetailModal, TaskForm } from '../src/components/tasks';
import { Screen } from '../src/screen';
import { useAppStore } from '../src/store';
import { tw, type, usePalette } from '../src/theme';
import type { Task } from '../src/types';
import { Button, ButtonText, EmptyState, Icon, T } from '../src/ui';
import { getProjectProgress, isOverdue } from '../src/utils/taskUtils';

/** rounded-xl border bg-white p-5: label and icon box in a row, the value mt-3 text-3xl bold. */
function StatCard({
  label,
  value,
  icon,
  color,
  bg,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  color: string;
  bg: string;
}) {
  const p = usePalette();
  return (
    <View
      style={{
        flex: 1,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: p.surface,
        padding: 20,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={[type.sm, { color: p.muted }]}>{label}</T>
        <View
          style={{
            width: 36,
            height: 36,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 8,
            backgroundColor: bg,
          }}
        >
          <Icon icon={icon} size={16} color={color} />
        </View>
      </View>
      <T style={[type.x3, { marginTop: 12, fontWeight: '700', color: p.heading }]}>{value}</T>
    </View>
  );
}

/** A section title row: mb-4 flex items-center justify-between, h2 text-base semibold. */
function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={{
        marginBottom: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <T accessibilityRole="header" style={[type.base, { fontWeight: '600', color: p.heading }]}>
        {title}
      </T>
      {children}
    </View>
  );
}

export default function Dashboard() {
  const p = usePalette();
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const router = useRouter();
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const overdueTasks = tasks.filter((t) => isOverdue(t.dueDate) && t.status !== 'done').length;

  const upcomingTasks = tasks
    .filter((t) => {
      if (!t.dueDate || t.status === 'done') return false;
      const due = parseISO(t.dueDate);
      return isWithinInterval(due, { start: new Date(), end: addDays(new Date(), 7) });
    })
    .slice(0, 4);

  const recentTasks = [...tasks]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const getProject = (id: string) => projects.find((pr) => pr.id === id);
  const activeProjects = projects.filter((pr) => pr.status === 'active');

  return (
    <Screen
      title="Dashboard"
      newKind="task"
      onNew={() => setTaskFormOpen(true)}
      gap={32}
      overlay={
        <>
          {/* Both forms stay mounted like the web's (their state starts at mount); the Modal draws nothing while closed. */}
          <TaskForm isOpen={taskFormOpen} onClose={() => setTaskFormOpen(false)} />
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
        </>
      }
    >
      {/* Stats: grid grid-cols-2 gap-4 */}
      <View style={{ rowGap: 16 }}>
        <View style={{ flexDirection: 'row', columnGap: 16 }}>
          <StatCard
            label="Total Tasks"
            value={totalTasks}
            icon={CheckSquare}
            color={tw.indigo600}
            bg={tw.indigo50}
          />
          <StatCard
            label="Completed"
            value={doneTasks}
            icon={TrendingUp}
            color={tw.green600}
            bg={tw.green50}
          />
        </View>
        <View style={{ flexDirection: 'row', columnGap: 16 }}>
          <StatCard
            label="In Progress"
            value={inProgressTasks}
            icon={Clock}
            color={tw.blue600}
            bg={tw.blue50}
          />
          <StatCard label="Overdue" value={overdueTasks} icon={AlertCircle} color={tw.red600} bg={tw.red50} />
        </View>
      </View>

      {/* Projects overview */}
      <View>
        <SectionHead title="Active Projects">
          <Button label="View all" variant="ghost" size="sm" onPress={() => router.navigate('/projects')}>
            <ButtonText variant="ghost" size="sm">
              View all
            </ButtonText>
          </Button>
        </SectionHead>

        {activeProjects.length === 0 ? (
          <View
            style={{
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: p.border,
              paddingVertical: 40,
              alignItems: 'center',
            }}
          >
            <T style={[type.sm, { color: p.muted, textAlign: 'center' }]}>No active projects yet.</T>
            <Button
              label="Create Project"
              size="sm"
              style={{ marginTop: 12 }}
              onPress={() => router.navigate('/projects')}
            >
              <Icon icon={Plus} size={16} color={tw.white} />
              <ButtonText size="sm">Create Project</ButtonText>
            </Button>
          </View>
        ) : (
          <View style={{ rowGap: 16 }}>
            {activeProjects.map((project) => {
              const projectTasks = tasks.filter((t) => t.projectId === project.id);
              const progress = getProjectProgress(projectTasks);
              const done = projectTasks.filter((t) => t.status === 'done').length;
              const initial = project.name.charAt(0);
              return (
                <Pressable
                  key={project.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${initial} ${project.name} ${done}/${projectTasks.length} tasks done ${progress}%`}
                  onPress={() => router.push(`/projects/${project.id}`)}
                  style={{
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: p.border,
                    backgroundColor: p.surface,
                    padding: 16,
                  }}
                >
                  <View
                    style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', columnGap: 10 }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: project.color,
                      }}
                    >
                      <T style={[type.sm, { fontWeight: '700', color: tw.white }]}>{initial}</T>
                    </View>
                    <T style={[type.sm, { fontWeight: '600', color: p.heading }]}>{project.name}</T>
                  </View>
                  <View
                    style={{
                      marginBottom: 6,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <T style={[type.xs, { color: p.muted }]}>
                      {done}/{projectTasks.length} tasks done
                    </T>
                    <T style={[type.xs, { color: p.muted }]}>{progress}%</T>
                  </View>
                  <View
                    style={{ height: 6, borderRadius: 9999, overflow: 'hidden', backgroundColor: p.chip }}
                  >
                    <View
                      style={{
                        height: '100%',
                        width: `${progress}%`,
                        borderRadius: 9999,
                        backgroundColor: project.color,
                      }}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* grid gap-8: Due soon, then Recently added (one column at phone width) */}
      <View style={{ rowGap: 32 }}>
        <View>
          <SectionHead title="Due This Week">
            <View
              style={{
                borderRadius: 9999,
                backgroundColor: tw.orange100,
                paddingHorizontal: 8,
                paddingVertical: 2,
              }}
            >
              <T style={[type.xs, { fontWeight: '500', color: tw.orange700 }]}>
                {upcomingTasks.length} tasks
              </T>
            </View>
          </SectionHead>
          {upcomingTasks.length === 0 ? (
            <EmptyState
              icon={Clock}
              iconSize={28}
              title="Nothing due soon"
              description="You're all caught up for the week."
            />
          ) : (
            <View style={{ rowGap: 12 }}>
              {upcomingTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  project={getProject(task.projectId)}
                  onEdit={setEditTask}
                  onView={setSelectedTask}
                />
              ))}
            </View>
          )}
        </View>

        <View>
          <SectionHead title="Recently Added">
            <Button label="View all" variant="ghost" size="sm" onPress={() => router.navigate('/tasks')}>
              <ButtonText variant="ghost" size="sm">
                View all
              </ButtonText>
            </Button>
          </SectionHead>
          {recentTasks.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              iconSize={28}
              title="No tasks yet"
              description="Create your first task to get started."
              action={
                <Button label="New Task" size="sm" onPress={() => setTaskFormOpen(true)}>
                  <Icon icon={Plus} size={16} color={tw.white} />
                  <ButtonText size="sm">New Task</ButtonText>
                </Button>
              }
            />
          ) : (
            <View style={{ rowGap: 12 }}>
              {recentTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  project={getProject(task.projectId)}
                  onEdit={setEditTask}
                  onView={setSelectedTask}
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}
