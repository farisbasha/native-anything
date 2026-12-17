// Port of components/projects: ProjectCard, ProjectForm.
import { useRouter } from 'expo-router';
import { Calendar, CheckSquare } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAppStore } from '../store';
import { tw, type, usePalette } from '../theme';
import type { Project, ProjectStatus } from '../types';
import {
  Button,
  ButtonText,
  ConfirmModal,
  DateInput,
  Icon,
  Input,
  Modal,
  Pill,
  ProgressBar,
  Select,
  T,
  TagBadge,
  Textarea,
} from '../ui';
import { formatDate, toInputDate } from '../utils/formatDate';
import { getProjectProgress } from '../utils/taskUtils';
import { ActionMenu, dateFromInput, HiddenActions } from './tasks';

const statusLabels: Record<string, { label: string; bg: string; fg: string }> = {
  active: { label: 'Active', bg: tw.green100, fg: tw.green700 },
  on_hold: { label: 'On Hold', bg: tw.yellow100, fg: tw.yellow700 },
  completed: { label: 'Completed', bg: tw.slate100, fg: tw.slate600 },
  archived: { label: 'Archived', bg: tw.slate100, fg: tw.slate500 },
};

export function ProjectCard({ project, onEdit }: { project: Project; onEdit: (p: Project) => void }) {
  const p = usePalette();
  const tasks = useAppStore((s) => s.tasks);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const addToast = useAppStore((s) => s.addToast);
  const setActiveProject = useAppStore((s) => s.setActiveProject);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const progress = getProjectProgress(projectTasks);
  const statusConfig = statusLabels[project.status];

  function handleView() {
    setActiveProject(project.id);
    router.push(`/projects/${project.id}`);
  }

  function handleDelete() {
    deleteProject(project.id);
    addToast({
      type: 'success',
      title: 'Project deleted',
      message: `"${project.name}" and its tasks were removed.`,
    });
  }

  return (
    <>
      {/* rounded-xl border bg-white p-5 */}
      <View
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: p.border,
          backgroundColor: p.surface,
          padding: 20,
          zIndex: menuOpen ? 10 : 0,
        }}
      >
        {/* Header: mb-4 flex items-start justify-between gap-2 */}
        <View
          style={{
            marginBottom: 16,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            columnGap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12, flexShrink: 1 }}>
            {/* h-10 w-10 rounded-xl, the project colour at alpha 0x20, the initial in text-lg bold */}
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: `${project.color}20`,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T style={[type.lg, { fontWeight: '700', color: project.color }]}>
                {project.name.charAt(0).toUpperCase()}
              </T>
            </View>
            {/*
              The name (an inline-block button) and the status (an inline-block span, mt-0.5) share one line of text when they fit
              and wrap otherwise ("Q1 Marketing Campaign"). Each line box is 24 dp (the div's 16 / 24 strut); baseline alignment
              puts the name 3 dp and the status 5 dp below the line's top (web tree: name y290, status text y294, line top 287).
            */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1 }}>
              <View style={{ height: 24, paddingTop: 3 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={project.name} onPress={handleView}>
                  <T style={[type.sm, { fontWeight: '600', color: p.heading }]}>{project.name}</T>
                </Pressable>
              </View>
              <View style={{ height: 24, paddingTop: 5 }}>
                <Pill label={statusConfig.label} bg={statusConfig.bg} fg={statusConfig.fg} px={8} small />
              </View>
            </View>
          </View>

          <HiddenActions label="Project actions" open={menuOpen} onPress={() => setMenuOpen((v) => !v)}>
            {menuOpen && (
              <ActionMenu
                items={[
                  {
                    label: 'View project',
                    onPress: () => {
                      setMenuOpen(false);
                      handleView();
                    },
                  },
                  {
                    label: 'Edit project',
                    onPress: () => {
                      setMenuOpen(false);
                      onEdit(project);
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

        {project.description ? (
          <T numberOfLines={2} style={[type.xs, { marginBottom: 16, color: p.muted }]}>
            {project.description}
          </T>
        ) : null}

        <View style={{ marginBottom: 16 }}>
          <View
            style={{
              marginBottom: 6,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <T style={[type.xs, { color: p.muted }]}>Progress</T>
            <T style={[type.xs, { fontWeight: '500', color: p.body }]}>{progress}%</T>
          </View>
          <ProgressBar value={progress} color={project.color} />
        </View>

        {project.tags.length > 0 && (
          <View style={{ marginBottom: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {project.tags.slice(0, 3).map((tag) => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
            <Icon icon={CheckSquare} size={14} color={p.faint} />
            <T style={[type.xs, { color: p.faint }]}>{projectTasks.length} tasks</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
            <Icon icon={Calendar} size={14} color={p.faint} />
            <T style={[type.xs, { color: p.faint }]}>
              {project.dueDate ? formatDate(project.dueDate) : 'No deadline'}
            </T>
          </View>
        </View>
      </View>

      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete Project"
        message={`Deleting "${project.name}" will also remove all ${projectTasks.length} tasks. This cannot be undone.`}
        confirmLabel="Delete Project"
        isDestructive
      />
    </>
  );
}

const PROJECT_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#ec4899',
];

interface ProjectValues {
  name: string;
  description: string;
  color: string;
  status: ProjectStatus;
  dueDate: string;
  tags: string;
}

export function ProjectForm({
  isOpen,
  onClose,
  editProject,
}: {
  isOpen: boolean;
  onClose: () => void;
  editProject?: Project | null;
}) {
  const p = usePalette();
  const addProject = useAppStore((s) => s.addProject);
  const updateProject = useAppStore((s) => s.updateProject);
  const addToast = useAppStore((s) => s.addToast);

  const [values, setValues] = useState<ProjectValues>({
    name: editProject?.name || '',
    description: editProject?.description || '',
    color: editProject?.color || PROJECT_COLORS[0],
    status: editProject?.status || 'active',
    dueDate: toInputDate(editProject?.dueDate || null),
    tags: editProject?.tags.join(', ') || '',
  });
  const [errors, setErrors] = useState<{ name?: string }>({});

  function handleChange(field: keyof ProjectValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field === 'name' && errors.name) setErrors({ name: undefined });
  }

  function handleSubmit() {
    if (!values.name.trim()) {
      setErrors({ name: 'Project name is required.' });
      return;
    }
    const parsedTags = values.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const data = {
      name: values.name.trim(),
      description: values.description.trim(),
      color: values.color,
      status: values.status,
      dueDate: dateFromInput(values.dueDate),
      tags: parsedTags,
    };
    if (editProject) {
      updateProject(editProject.id, data);
      addToast({ type: 'success', title: 'Project updated', message: `"${values.name}" has been updated.` });
    } else {
      addProject(data);
      addToast({ type: 'success', title: 'Project created', message: `"${values.name}" is ready.` });
    }
    onClose();
    setErrors({});
  }

  function handleClose() {
    onClose();
    setErrors({});
  }

  const submitLabel = editProject ? 'Save Changes' : 'Create Project';
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={editProject ? 'Edit Project' : 'New Project'}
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
      {/* form space-y-4; the web's autoFocus on the name is left out (see PORT-LOG) */}
      <View style={{ rowGap: 16 }}>
        <Input
          label="Project Name *"
          placeholder="e.g., Website Redesign"
          value={values.name}
          onChangeText={(v) => handleChange('name', v)}
          error={errors.name}
        />
        <Textarea
          label="Description"
          placeholder="What is this project about?"
          value={values.description}
          onChangeText={(v) => handleChange('description', v)}
        />
        <View style={{ flexDirection: 'row', columnGap: 16 }}>
          <Select
            label="Status"
            value={values.status}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'on_hold', label: 'On Hold' },
              { value: 'completed', label: 'Completed' },
              { value: 'archived', label: 'Archived' },
            ]}
            onChange={(v) => handleChange('status', v)}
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
          placeholder="e.g., design, frontend, urgent"
          value={values.tags}
          onChangeText={(v) => handleChange('tags', v)}
        />

        {/* Colour picker: aria-pressed toggles, h-7 w-7 rounded-full gap-2; the chosen one has a 3 px outline 2 px out */}
        <View style={{ rowGap: 6 }}>
          <T style={[type.sm, { fontWeight: '500', color: p.body }]}>Project Color</T>
          <View style={{ flexDirection: 'row', columnGap: 8 }}>
            {PROJECT_COLORS.map((color) => {
              const on = values.color === color;
              // The chosen colour's outline (3 px, 2 px out) is a sibling under the button, not inside it, so the
              // button holds no painted empty view (the in-app tree would list one as a mark; the web lists none).
              return (
                <View key={color} style={{ width: 28, height: 28 }}>
                  {on ? <View pointerEvents="none" style={{ position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderRadius: 19, borderWidth: 3, borderColor: color }} /> : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Select color ${color}`}
                    accessibilityState={on ? { selected: true } : undefined}
                    onPress={() => handleChange('color', color)}
                    style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color }}
                  />
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
