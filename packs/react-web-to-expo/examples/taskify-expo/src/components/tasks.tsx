// Port of components/tasks: TaskCard, TaskFilters (TaskFiltersBar), TaskForm, TaskDetailModal.
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CheckSquare,
  Clock,
  Edit3,
  FolderKanban,
  MoreVertical,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAppStore } from '../store';
import { tw, type, usePalette } from '../theme';
import type { Priority, Project, SortField, Task, TaskStatus } from '../types';
import {
  Button,
  ButtonText,
  ConfirmModal,
  DateInput,
  Icon,
  Input,
  Modal,
  type Option,
  Pill,
  PriorityBadge,
  ProgressBar,
  Select,
  StatusBadge,
  T,
  TagBadge,
  Textarea,
} from '../ui';
import { formatDate, formatRelative, toInputDate } from '../utils/formatDate';
import { getSubtaskProgress, isOverdue } from '../utils/taskUtils';

/**
 * The "actions" button of a card: `opacity-0 group-hover:opacity-100` on the web, so the web tree lists its icon (drawn in the
 * card's white) and not the button. Here: opacity 0.01 (0 would drop the icon from the in-app tree) and `accessible={false}`.
 */
export function HiddenActions({ open, onPress, children }: { label: string; open: boolean; onPress: () => void; children?: React.ReactNode }) {
  const p = usePalette();
  // No accessibilityLabel and no role: with `accessible={false}` a label alone would still be dumped as a named label node.
  return (
    <View>
      <Pressable
        accessible={false}
        onPress={onPress}
        style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 8, opacity: open ? 1 : 0.01 }}
      >
        <Icon icon={MoreVertical} size={16} color={p.ghost} />
      </Pressable>
      {children}
    </View>
  );
}

/** The drop-down of a card's actions: `absolute right-0 mt-1 w-36 rounded-lg border py-1`. */
export function ActionMenu({ items }: { items: { label: string; danger?: boolean; onPress: () => void }[] }) {
  const p = usePalette();
  return (
    <View
      style={{
        position: 'absolute',
        right: 0,
        top: 32,
        zIndex: 20,
        width: 144,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: p.divider,
        backgroundColor: p.surface,
        paddingVertical: 4,
      }}
    >
      {items.map((it, i) => (
        <View key={it.label}>
          {it.danger && i > 0 ? (
            <View style={{ marginVertical: 4, height: 1, backgroundColor: p.divider }} />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={it.label}
            onPress={it.onPress}
            style={{ paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <T style={[type.sm, { color: it.danger ? tw.red600 : p.body }]}>{it.label}</T>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function TaskCard({
  task,
  project,
  onEdit,
  onView,
}: {
  task: Task;
  project?: Project;
  onEdit: (t: Task) => void;
  onView: (t: Task) => void;
}) {
  const p = usePalette();
  const deleteTask = useAppStore((s) => s.deleteTask);
  const addToast = useAppStore((s) => s.addToast);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const subtaskProgress = getSubtaskProgress(task);
  const overdue = isOverdue(task.dueDate) && task.status !== 'done';

  function handleDelete() {
    deleteTask(task.id);
    addToast({ type: 'success', title: 'Task deleted', message: `"${task.title}" was removed.` });
  }

  return (
    <>
      {/* rounded-xl border bg-white p-4; border red-200 when overdue */}
      <View
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: overdue ? tw.red200 : p.border,
          backgroundColor: p.surface,
          padding: 16,
          zIndex: menuOpen ? 10 : 0,
        }}
      >
        {/* Top row: badges + menu (mb-3, items-center, gap-2) */}
        <View
          style={{
            marginBottom: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: 8,
          }}
        >
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flexShrink: 1 }}
          >
            <PriorityBadge priority={task.priority} />
            <StatusBadge status={task.status} />
          </View>
          <HiddenActions label="Task actions" open={menuOpen} onPress={() => setMenuOpen((v) => !v)}>
            {menuOpen && (
              <ActionMenu
                items={[
                  {
                    label: 'View details',
                    onPress: () => {
                      setMenuOpen(false);
                      onView(task);
                    },
                  },
                  {
                    label: 'Edit task',
                    onPress: () => {
                      setMenuOpen(false);
                      onEdit(task);
                    },
                  },
                  {
                    label: 'Delete',
                    danger: true,
                    onPress: () => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    },
                  },
                ]}
              />
            )}
          </HiddenActions>
        </View>

        {/* Title: a block button, text-sm semibold, mb-1 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={task.title}
          onPress={() => onView(task)}
          style={{ marginBottom: 4 }}
        >
          <T style={[type.sm, { fontWeight: '600', color: p.heading }]}>{task.title}</T>
        </Pressable>

        {/* Description: mb-3 line-clamp-2 text-xs */}
        {task.description ? (
          <T numberOfLines={2} style={[type.xs, { marginBottom: 12, color: p.muted }]}>
            {task.description}
          </T>
        ) : null}

        {task.subtasks.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <ProgressBar value={subtaskProgress} showLabel color={project?.color || '#6366f1'} />
            <T style={[type.xs10, { marginTop: 4, color: p.faint }]}>
              {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length} subtasks
            </T>
          </View>
        )}

        {task.tags.length > 0 && (
          <View style={{ marginBottom: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {task.tags.slice(0, 3).map((tag) => (
              <TagBadge key={tag} tag={tag} />
            ))}
            {task.tags.length > 3 && <T style={[type.xs10, { color: p.faint }]}>+{task.tags.length - 3}</T>}
          </View>
        )}

        {/* Footer: due date + project */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
            {overdue && <Icon icon={AlertCircle} size={12} color={tw.red500} />}
            {!overdue && <Icon icon={Calendar} size={12} color={p.faint} />}
            <T style={[type.xs, { color: overdue ? tw.red500 : p.faint }]}>
              {task.dueDate ? formatDate(task.dueDate) : 'No due date'}
            </T>
          </View>
          {project && <Pill label={project.name} bg={project.color} fg={tw.white} px={8} small />}
        </View>
      </View>

      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete Task"
        message={`Are you sure you want to delete "${task.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        isDestructive
      />
    </>
  );
}

/** TaskFiltersBar: search, then a wrapping row of selects (flex-wrap gap-2), the sort group pushed right (ml-auto). */
export function TaskFiltersBar() {
  const p = usePalette();
  const filters = useAppStore((s) => s.filters);
  const setFilter = useAppStore((s) => s.setFilter);
  const resetFilters = useAppStore((s) => s.resetFilters);
  const projects = useAppStore((s) => s.projects);

  const hasActiveFilters =
    filters.search || filters.status !== 'all' || filters.priority !== 'all' || filters.projectId !== 'all';

  const projectOptions: Option[] = [
    { value: 'all', label: 'All Projects' },
    ...projects.map((pr) => ({ value: pr.id, label: pr.name })),
  ];
  const statusOptions: Option[] = [
    { value: 'all', label: 'All Status' },
    { value: 'todo', label: 'To Do' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'in_review', label: 'In Review' },
    { value: 'done', label: 'Done' },
  ];
  const priorityOptions: Option[] = [
    { value: 'all', label: 'All Priority' },
    { value: 'critical', label: 'Critical' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
  ];
  const sortOptions: Option[] = [
    { value: 'createdAt', label: 'Date Created' },
    { value: 'dueDate', label: 'Due Date' },
    { value: 'priority', label: 'Priority' },
    { value: 'title', label: 'Title' },
    { value: 'status', label: 'Status' },
  ];
  const sortLabel = `Sort ${filters.sortDirection === 'asc' ? 'descending' : 'ascending'}`;

  // Widths: `w-auto min-w-[...]` selects are as wide as their longest option in Chrome; copied from the web tree's rects
  // (200, 117, 111, 130), which a native field cannot size by itself (form.08).
  return (
    <View style={{ rowGap: 12 }}>
      <Input
        placeholder="Search tasks by title, description, or tag..."
        value={filters.search}
        onChangeText={(v) => setFilter('search', v)}
        leftIcon={Search}
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Icon icon={SlidersHorizontal} size={16} color={tw.slate400} />
        <Select
          ariaLabel="Filter by project"
          value={filters.projectId}
          options={projectOptions}
          onChange={(v) => setFilter('projectId', v)}
          style={{ width: 200 }}
        />
        <Select
          ariaLabel="Filter by status"
          value={filters.status}
          options={statusOptions}
          onChange={(v) => setFilter('status', v as TaskStatus | 'all')}
          style={{ width: 117 }}
        />
        <Select
          ariaLabel="Filter by priority"
          value={filters.priority}
          options={priorityOptions}
          onChange={(v) => setFilter('priority', v as Priority | 'all')}
          style={{ width: 111 }}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4, marginLeft: 'auto' }}>
          <Icon icon={ArrowUpDown} size={16} color={tw.slate400} />
          <Select
            ariaLabel="Sort by"
            value={filters.sortField}
            options={sortOptions}
            onChange={(v) => setFilter('sortField', v as SortField)}
            style={{ width: 130 }}
          />
          <Button
            label={sortLabel}
            variant="outline"
            size="icon"
            onPress={() => setFilter('sortDirection', filters.sortDirection === 'asc' ? 'desc' : 'asc')}
          >
            <T style={[type.xs, { fontWeight: '700', color: p.body }]}>
              {filters.sortDirection === 'asc' ? '↑' : '↓'}
            </T>
          </Button>
          {hasActiveFilters ? (
            <Button label="Clear" variant="ghost" size="sm" onPress={resetFilters}>
              <Icon icon={X} size={14} color={p.ghost} />
              <ButtonText variant="ghost" size="sm">
                Clear
              </ButtonText>
            </Button>
          ) : null}
        </View>
      </View>
    </View>
  );
}

interface TaskValues {
  title: string;
  description: string;
  projectId: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  tags: string;
}

interface TaskErrors {
  title?: string;
  projectId?: string;
}

function validate(values: TaskValues): TaskErrors {
  const errors: TaskErrors = {};
  if (!values.title.trim()) errors.title = 'Task title is required.';
  if (!values.projectId) errors.projectId = 'Please select a project.';
  return errors;
}

/** `new Date('yyyy-mm-dd').toISOString()` as the web does (UTC midnight); an unparsable string gives no date instead of a throw. */
export function dateFromInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function TaskForm({
  isOpen,
  onClose,
  editTask,
  defaultProjectId,
}: {
  isOpen: boolean;
  onClose: () => void;
  editTask?: Task | null;
  defaultProjectId?: string;
}) {
  const projects = useAppStore((s) => s.projects);
  const addTask = useAppStore((s) => s.addTask);
  const updateTask = useAppStore((s) => s.updateTask);
  const addToast = useAppStore((s) => s.addToast);

  const [values, setValues] = useState<TaskValues>({
    title: editTask?.title || '',
    description: editTask?.description || '',
    projectId: editTask?.projectId || defaultProjectId || projects[0]?.id || '',
    status: editTask?.status || 'todo',
    priority: editTask?.priority || 'medium',
    dueDate: toInputDate(editTask?.dueDate || null),
    tags: editTask?.tags.join(', ') || '',
  });
  const [errors, setErrors] = useState<TaskErrors>({});

  function handleChange(field: keyof TaskValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof TaskErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleSubmit() {
    const validationErrors = validate(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    const parsedTags = values.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const data = {
      title: values.title.trim(),
      description: values.description.trim(),
      projectId: values.projectId,
      status: values.status,
      priority: values.priority,
      dueDate: dateFromInput(values.dueDate),
      tags: parsedTags,
    };
    if (editTask) {
      updateTask(editTask.id, data);
      addToast({ type: 'success', title: 'Task updated', message: `"${values.title}" has been updated.` });
    } else {
      addTask({ ...data, subtasks: [] });
      addToast({ type: 'success', title: 'Task created', message: `"${values.title}" was added.` });
    }
    onClose();
    setValues({
      title: '',
      description: '',
      projectId: defaultProjectId || projects[0]?.id || '',
      status: 'todo',
      priority: 'medium',
      dueDate: '',
      tags: '',
    });
    setErrors({});
  }

  function handleClose() {
    onClose();
    setErrors({});
  }

  const submitLabel = editTask ? 'Save Changes' : 'Create Task';
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={editTask ? 'Edit Task' : 'New Task'}
      size="md"
      footer={
        <>
          <Button label="Cancel" variant="outline" onPress={handleClose}>
            <ButtonText variant="outline">Cancel</ButtonText>
          </Button>
          <Button label={submitLabel} onPress={handleSubmit}>
            <ButtonText>{submitLabel}</ButtonText>
          </Button>
        </>
      }
    >
      {/* form space-y-4; no autoFocus (see PORT-LOG) */}
      <View style={{ rowGap: 16 }}>
        <Input
          label="Task Title *"
          placeholder="e.g., Design the onboarding flow"
          value={values.title}
          onChangeText={(v) => handleChange('title', v)}
          error={errors.title}
        />
        <Textarea
          label="Description"
          placeholder="Describe the task in more detail..."
          value={values.description}
          onChangeText={(v) => handleChange('description', v)}
        />
        <View style={{ flexDirection: 'row', columnGap: 16 }}>
          <Select
            label="Project *"
            value={values.projectId}
            error={errors.projectId}
            options={[
              { value: '', label: 'Select project' },
              ...projects.map((pr) => ({ value: pr.id, label: pr.name })),
            ]}
            onChange={(v) => handleChange('projectId', v)}
            style={{ flex: 1 }}
          />
          <Select
            label="Status"
            value={values.status}
            options={[
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'in_review', label: 'In Review' },
              { value: 'done', label: 'Done' },
            ]}
            onChange={(v) => handleChange('status', v)}
            style={{ flex: 1 }}
          />
        </View>
        <View style={{ flexDirection: 'row', columnGap: 16 }}>
          <Select
            label="Priority"
            value={values.priority}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'critical', label: 'Critical' },
            ]}
            onChange={(v) => handleChange('priority', v)}
            style={{ flex: 1 }}
          />
          <View style={{ flex: 1 }}>
            <DateInput
              label="Due Date"
              value={values.dueDate}
              onChangeText={(v) => handleChange('dueDate', v)}
            />
          </View>
        </View>
        <Input
          label="Tags"
          placeholder="e.g., design, frontend, api"
          value={values.tags}
          onChangeText={(v) => handleChange('tags', v)}
        />
        {/* `!mt-1`, but Tailwind 4's space-y-4 is a margin-bottom on the field before it, and the two collapse: still 16 (web tree: 589 to 604) */}
        <T style={[type.xs, { color: tw.slate400 }]}>Separate tags with commas</T>
      </View>
    </Modal>
  );
}

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onEdit,
}: {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (t: Task) => void;
}) {
  const p = usePalette();
  const projects = useAppStore((s) => s.projects);
  const updateTask = useAppStore((s) => s.updateTask);
  const toggleSubtask = useAppStore((s) => s.toggleSubtask);
  const addToast = useAppStore((s) => s.addToast);
  // The web's modal shows the task object it was opened with; read the live one so subtask toggles show.
  const live = useAppStore((s) => (task ? s.tasks.find((t) => t.id === task.id) : undefined));

  if (!task) return null;
  const current = live ?? task;
  const project = projects.find((pr) => pr.id === current.projectId);
  const subtaskProgress = getSubtaskProgress(current);
  const overdue = isOverdue(current.dueDate) && current.status !== 'done';

  function handleStatusChange(status: TaskStatus) {
    updateTask(current.id, { status });
    addToast({
      type: 'info',
      title: 'Status updated',
      message: `Task moved to "${status.replace('_', ' ')}".`,
    });
  }

  const meta = [
    { icon: FolderKanban, label: 'Project', value: project?.name || 'Unknown', red: false },
    { icon: Calendar, label: 'Due Date', value: formatDate(current.dueDate), red: overdue },
    { icon: Clock, label: 'Created', value: formatRelative(current.createdAt), red: false },
    { icon: Clock, label: 'Last Updated', value: formatRelative(current.updatedAt), red: false },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Task Details"
      size="lg"
      footer={
        <>
          <Button label="Close" variant="outline" onPress={onClose}>
            <ButtonText variant="outline">Close</ButtonText>
          </Button>
          <Button
            label="Edit Task"
            onPress={() => {
              onClose();
              onEdit(current);
            }}
          >
            <Icon icon={Edit3} size={16} color={tw.white} />
            <ButtonText>Edit Task</ButtonText>
          </Button>
        </>
      }
    >
      <View style={{ rowGap: 20 }}>
        <View>
          <View style={{ marginBottom: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <PriorityBadge priority={current.priority} />
            <StatusBadge status={current.status} />
            {overdue && <Pill label="Overdue" bg={tw.red100} fg={tw.red700} />}
          </View>
          <T accessibilityRole="header" style={[type.xl, { fontWeight: '600', color: p.heading }]}>
            {current.title}
          </T>
        </View>

        {current.description ? (
          <T style={[type.sm, { lineHeight: 22.75, color: p.ghost }]}>{current.description}</T>
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            rowGap: 12,
            columnGap: 12,
            borderRadius: 12,
            backgroundColor: p.statBg,
            padding: 16,
          }}
        >
          {meta.map((m) => (
            <View
              key={m.label}
              style={{ width: '47%', flexDirection: 'row', alignItems: 'center', columnGap: 8 }}
            >
              <Icon icon={m.icon} size={16} color={tw.slate400} />
              <View>
                <T
                  style={[type.xs10, { textTransform: 'uppercase', letterSpacing: 0.25, color: tw.slate400 }]}
                >
                  {m.label}
                </T>
                <T style={[type.sm, { fontWeight: '500', color: m.red ? tw.red600 : p.body }]}>{m.value}</T>
              </View>
            </View>
          ))}
        </View>

        <Select
          label="Update Status"
          value={current.status}
          options={[
            { value: 'todo', label: 'To Do' },
            { value: 'in_progress', label: 'In Progress' },
            { value: 'in_review', label: 'In Review' },
            { value: 'done', label: 'Done' },
          ]}
          onChange={(v) => handleStatusChange(v as TaskStatus)}
        />

        {current.subtasks.length > 0 && (
          <View>
            <View
              style={{
                marginBottom: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
                <Icon icon={CheckSquare} size={16} color={tw.slate400} />
                <T style={[type.sm, { fontWeight: '500', color: p.body }]}>Subtasks</T>
              </View>
              <T style={[type.xs, { color: tw.slate400 }]}>
                {current.subtasks.filter((s) => s.completed).length}/{current.subtasks.length}
              </T>
            </View>
            <ProgressBar value={subtaskProgress} color={project?.color} style={{ marginBottom: 12 }} />
            <View style={{ rowGap: 8 }}>
              {current.subtasks.map((subtask) => (
                <Pressable
                  key={subtask.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={subtask.title}
                  accessibilityState={{ checked: subtask.completed }}
                  onPress={() => toggleSubtask(current.id, subtask.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    columnGap: 12,
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      borderWidth: 1,
                      borderColor: subtask.completed ? tw.indigo600 : tw.slate300,
                      backgroundColor: subtask.completed ? tw.indigo600 : tw.white,
                    }}
                  />
                  <T
                    style={[
                      type.sm,
                      subtask.completed
                        ? { color: tw.slate400, textDecorationLine: 'line-through' }
                        : { color: p.body },
                    ]}
                  >
                    {subtask.title}
                  </T>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {current.tags.length > 0 && (
          <View>
            <View style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
              <Icon icon={Tag} size={16} color={tw.slate400} />
              <T style={[type.sm, { fontWeight: '500', color: p.body }]}>Tags</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {current.tags.map((tag) => (
                <TagBadge key={tag} tag={tag} />
              ))}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
