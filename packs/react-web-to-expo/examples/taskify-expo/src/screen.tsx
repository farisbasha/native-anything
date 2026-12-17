// The page frame of every route: AppLayout's `main > div.flex-1.overflow-y-auto` with the page's sticky Header on top.
import type { ReactNode } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { Header } from './components/layout';
import { usePalette } from './theme';

/**
 * One vertical ScrollView per screen, the one the web scrolls (stack.08); the Header stays outside it, as `sticky top-0` keeps it
 * in view. `px-4 py-6` of the page's container is the content padding; `gap` is the page's `space-y-*`.
 */
export function Screen({
  title,
  onNew,
  newKind,
  gap,
  children,
  overlay,
}: {
  title: string;
  onNew?: () => void;
  newKind?: 'task' | 'project';
  gap?: number;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  const p = usePalette();
  const content: ViewStyle = {
    paddingHorizontal: 16,
    paddingVertical: 24,
    ...(gap ? { rowGap: gap } : null),
  };
  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <Header
        title={title}
        onNewTask={newKind === 'task' ? onNew : undefined}
        onNewProject={newKind === 'project' ? onNew : undefined}
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {overlay}
    </View>
  );
}
