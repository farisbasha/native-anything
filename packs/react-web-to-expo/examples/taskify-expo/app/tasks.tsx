// Port of src/pages/AllTasks.tsx (route "/tasks").
import { CheckSquare, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { TaskCard, TaskDetailModal, TaskFiltersBar, TaskForm } from '../src/components/tasks';
import { Screen } from '../src/screen';
import { useAppStore } from '../src/store';
import { tw, type, usePalette } from '../src/theme';
import type { Task } from '../src/types';
import { Button, ButtonText, EmptyState, Icon, T } from '../src/ui';
import { filterAndSortTasks } from '../src/utils/taskUtils';

export default function AllTasks() {
  const p = usePalette();
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const filters = useAppStore((s) => s.filters);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);

  const filteredTasks = filterAndSortTasks(tasks, filters);
  const getProject = (id: string) => projects.find((pr) => pr.id === id);

  return (
    <Screen
      title="All Tasks"
      newKind="task"
      onNew={() => setTaskFormOpen(true)}
      gap={24}
      overlay={
        <>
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
      <TaskFiltersBar />

      {/* Count + the `sm:hidden` "New" button */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={[type.sm, { color: p.muted }]}>
          {filteredTasks.length} task{filteredTasks.length !== 1 ? 's' : ''}
          {tasks.length !== filteredTasks.length && ` (filtered from ${tasks.length})`}
        </T>
        <Button label="New" size="sm" onPress={() => setTaskFormOpen(true)}>
          <Icon icon={Plus} size={16} color={tw.white} />
          <ButtonText size="sm">New</ButtonText>
        </Button>
      </View>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          iconSize={32}
          title={tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
          description={
            tasks.length === 0
              ? 'Get started by creating your first task.'
              : "Try adjusting your filters to find what you're looking for."
          }
          action={
            tasks.length === 0 ? (
              <Button label="Create Task" onPress={() => setTaskFormOpen(true)}>
                <Icon icon={Plus} size={16} color={tw.white} />
                <ButtonText>Create Task</ButtonText>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <View style={{ rowGap: 16 }}>
          {filteredTasks.map((task) => (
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
    </Screen>
  );
}
