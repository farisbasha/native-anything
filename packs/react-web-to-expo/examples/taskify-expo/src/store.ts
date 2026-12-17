// Port of src/store/useAppStore.ts. Same state and actions; `persist` writes to AsyncStorage instead of localStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { seedProjects, seedTasks } from './data/seed';
import type { Project, Task, TaskFilters, Theme, Toast } from './types';
import { generateId } from './utils/generateId';

export const STORAGE_KEY = 'taskify-storage';

interface AppState {
  projects: Project[];
  tasks: Task[];
  theme: Theme;
  toasts: Toast[];
  activeProjectId: string | null;
  filters: TaskFilters;
  sidebarOpen: boolean;
  addProject: (project: Omit<Project, 'id' | 'createdAt'>) => void;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  setActiveProject: (id: string | null) => void;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  setFilter: <K extends keyof TaskFilters>(key: K, value: TaskFilters[K]) => void;
  resetFilters: () => void;
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  toggleTheme: () => void;
  setSidebarOpen: (open: boolean) => void;
  /** Settings "Reset": the web removes the storage key and reloads; here the data goes back to the seed in place. */
  resetWorkspace: () => void;
}

const defaultFilters: TaskFilters = {
  search: '',
  status: 'all',
  priority: 'all',
  projectId: 'all',
  sortField: 'createdAt',
  sortDirection: 'desc',
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      projects: seedProjects,
      tasks: seedTasks,
      theme: 'light',
      toasts: [],
      activeProjectId: null,
      filters: defaultFilters,
      sidebarOpen: false,

      addProject: (projectData) => {
        const newProject: Project = {
          ...projectData,
          id: generateId('proj'),
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ projects: [newProject, ...state.projects] }));
      },
      updateProject: (id, updates) => {
        set((state) => ({ projects: state.projects.map((p) => (p.id === id ? { ...p, ...updates } : p)) }));
      },
      deleteProject: (id) => {
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
          tasks: state.tasks.filter((t) => t.projectId !== id),
          activeProjectId: state.activeProjectId === id ? null : state.activeProjectId,
        }));
      },
      setActiveProject: (id) => set({ activeProjectId: id }),

      addTask: (taskData) => {
        const now = new Date().toISOString();
        const newTask: Task = { ...taskData, id: generateId('task'), createdAt: now, updatedAt: now };
        set((state) => ({ tasks: [newTask, ...state.tasks] }));
      },
      updateTask: (id, updates) => {
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t,
          ),
        }));
      },
      deleteTask: (id) => {
        set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }));
      },
      toggleSubtask: (taskId, subtaskId) => {
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  updatedAt: new Date().toISOString(),
                  subtasks: t.subtasks.map((s) =>
                    s.id === subtaskId ? { ...s, completed: !s.completed } : s,
                  ),
                }
              : t,
          ),
        }));
      },

      setFilter: (key, value) => {
        set((state) => ({ filters: { ...state.filters, [key]: value } }));
      },
      resetFilters: () => set({ filters: defaultFilters }),

      addToast: (toastData) => {
        const toast: Toast = { ...toastData, id: generateId('toast') };
        set((state) => ({ toasts: [...state.toasts, toast] }));
        // Auto-dismiss after 4s
        setTimeout(() => {
          get().removeToast(toast.id);
        }, 4000);
      },
      removeToast: (id) => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      },

      toggleTheme: () => {
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' }));
      },
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      resetWorkspace: () => {
        AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
        set({
          projects: seedProjects,
          tasks: seedTasks,
          theme: 'light',
          activeProjectId: null,
          filters: defaultFilters,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist data, not transient UI state like toasts
      partialize: (state) => ({
        projects: state.projects,
        tasks: state.tasks,
        theme: state.theme,
        activeProjectId: state.activeProjectId,
      }),
    },
  ),
);
