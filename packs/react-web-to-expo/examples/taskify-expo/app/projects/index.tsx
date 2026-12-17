// Port of src/pages/Projects.tsx (route "/projects").
import { FolderKanban, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ProjectCard, ProjectForm } from '../../src/components/projects';
import { Screen } from '../../src/screen';
import { useAppStore } from '../../src/store';
import { tw, type, usePalette } from '../../src/theme';
import type { Project, ProjectStatus } from '../../src/types';
import { Button, ButtonText, EmptyState, Icon, Input, T } from '../../src/ui';

const statusTabs: { value: 'all' | ProjectStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

export default function Projects() {
  const p = usePalette();
  const projects = useAppStore((s) => s.projects);
  const [formOpen, setFormOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | ProjectStatus>('all');

  const filtered = projects.filter((pr) => {
    const matchesSearch =
      !search ||
      pr.name.toLowerCase().includes(search.toLowerCase()) ||
      pr.description.toLowerCase().includes(search.toLowerCase());
    const matchesTab = activeTab === 'all' || pr.status === activeTab;
    return matchesSearch && matchesTab;
  });

  function handleEdit(project: Project) {
    setEditProject(project);
    setFormOpen(true);
  }

  function handleCloseForm() {
    setFormOpen(false);
    setEditProject(null);
  }

  return (
    <Screen
      title="Projects"
      newKind="project"
      onNew={() => setFormOpen(true)}
      overlay={<ProjectForm isOpen={formOpen} onClose={handleCloseForm} editProject={editProject} />}
    >
      {/* Toolbar: mb-6 flex-col gap-4 (the button is full width in the column) */}
      <View style={{ marginBottom: 24, rowGap: 16 }}>
        <Input placeholder="Search projects..." value={search} onChangeText={setSearch} leftIcon={Search} />
        <Button label="New Project" onPress={() => setFormOpen(true)}>
          <Icon icon={Plus} size={16} color={tw.white} />
          <ButtonText>New Project</ButtonText>
        </Button>
      </View>

      {/* Status tabs: mb-6 flex gap-1 overflow-x-auto, a row that scrolls sideways on its own (wider than the phone) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 24, flexGrow: 0 }}
        contentContainerStyle={{ columnGap: 4, alignItems: 'center' }}
      >
        {statusTabs.map((tab) => {
          const count =
            tab.value === 'all' ? projects.length : projects.filter((pr) => pr.status === tab.value).length;
          const on = activeTab === tab.value;
          return (
            <Pressable
              key={tab.value}
              accessibilityRole="button"
              accessibilityLabel={`${tab.label} ${count}`}
              onPress={() => setActiveTab(tab.value)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 6,
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 6,
                backgroundColor: on ? tw.indigo600 : undefined,
              }}
            >
              <T style={[type.sm, { fontWeight: '500', color: on ? tw.white : p.ghost }]}>{tab.label}</T>
              <View
                style={{
                  borderRadius: 9999,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  backgroundColor: on ? 'rgba(255, 255, 255, 0.2)' : p.chip,
                }}
              >
                <T style={[type.xs10, { fontWeight: '500', color: on ? tw.white : p.muted }]}>{count}</T>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          iconSize={32}
          title={search ? 'No projects match your search' : 'No projects yet'}
          description={
            search
              ? 'Try a different search term or clear the filter.'
              : 'Create your first project to start organizing your work.'
          }
          action={
            !search ? (
              <Button label="New Project" onPress={() => setFormOpen(true)}>
                <Icon icon={Plus} size={16} color={tw.white} />
                <ButtonText>New Project</ButtonText>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <View style={{ rowGap: 20 }}>
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} onEdit={handleEdit} />
          ))}
        </View>
      )}
    </Screen>
  );
}
