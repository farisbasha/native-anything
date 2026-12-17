// Port of src/pages/Settings.tsx (route "/settings").
import { Download, Moon, Sun, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { Screen } from '../src/screen';
import { useAppStore } from '../src/store';
import { tw, type, usePalette } from '../src/theme';
import { Button, ButtonText, ConfirmModal, Icon, T } from '../src/ui';

/** section rounded-xl border bg-white; a head with border-b px-6 py-4 (h2 text-sm semibold, p mt-0.5 text-xs). */
function SectionHead({ title, subtitle }: { title: string; subtitle: string }) {
  const p = usePalette();
  return (
    <View
      style={{
        borderBottomWidth: 1,
        borderBottomColor: p.divider,
        paddingHorizontal: 24,
        paddingVertical: 16,
      }}
    >
      <T accessibilityRole="header" style={[type.sm, { fontWeight: '600', color: p.heading }]}>
        {title}
      </T>
      <T style={[type.xs, { marginTop: 2, color: p.muted }]}>{subtitle}</T>
    </View>
  );
}

/** flex items-center justify-between: a title and a description on the left, a button on the right. */
function Row({
  title,
  titleColor,
  description,
  children,
}: {
  title: string;
  titleColor?: string;
  description: string;
  children: React.ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexShrink: 1 }}>
        <T style={[type.sm, { fontWeight: '500', color: titleColor ?? p.strong }]}>{title}</T>
        <T style={[type.xs, { color: p.muted }]}>{description}</T>
      </View>
      {children}
    </View>
  );
}

export default function Settings() {
  const p = usePalette();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const addToast = useAppStore((s) => s.addToast);
  const resetWorkspace = useAppStore((s) => s.resetWorkspace);
  const [resetConfirm, setResetConfirm] = useState(false);

  function handleExport() {
    // The web downloads taskify-export.json; a phone has no download folder to write to, so the JSON goes to the share sheet.
    const state = useAppStore.getState();
    const data = JSON.stringify({ projects: state.projects, tasks: state.tasks }, null, 2);
    Share.share({ message: data, title: 'taskify-export.json' }).catch(() => undefined);
    addToast({ type: 'success', title: 'Exported!', message: 'Your data has been downloaded.' });
  }

  const section = {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: p.border,
    backgroundColor: p.surface,
  } as const;

  return (
    <Screen
      title="Settings"
      gap={24}
      overlay={
        <ConfirmModal
          isOpen={resetConfirm}
          onClose={() => setResetConfirm(false)}
          onConfirm={resetWorkspace}
          title="Reset Workspace"
          message="This will permanently delete all your projects and tasks, and restore the original demo data. This cannot be undone."
          confirmLabel="Reset Everything"
          isDestructive
        />
      }
    >
      <View style={section}>
        <SectionHead title="Appearance" subtitle="Customize how Taskify looks" />
        <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
          <Row title="Dark Mode" description={theme === 'dark' ? 'Dark mode is on' : 'Using light mode'}>
            <Button
              label={theme === 'light' ? 'Enable Dark Mode' : 'Enable Light Mode'}
              variant="outline"
              onPress={toggleTheme}
            >
              <Icon icon={theme === 'light' ? Moon : Sun} size={16} color={p.body} />
              <ButtonText variant="outline">
                {theme === 'light' ? 'Enable Dark Mode' : 'Enable Light Mode'}
              </ButtonText>
            </Button>
          </Row>
        </View>
      </View>

      <View style={section}>
        <SectionHead title="Data Management" subtitle="Export or reset your workspace data" />
        <View style={{ paddingHorizontal: 24, paddingVertical: 20, rowGap: 16 }}>
          <Row title="Export Data" description="Download your projects and tasks as JSON">
            <Button label="Export" variant="outline" onPress={handleExport}>
              <Icon icon={Download} size={16} color={p.body} />
              <ButtonText variant="outline">Export</ButtonText>
            </Button>
          </Row>
          <View style={{ height: 1, backgroundColor: p.divider }} />
          <Row
            title="Reset Workspace"
            titleColor={tw.red600}
            description="Delete all your data and restore the demo content"
          >
            <Button label="Reset" variant="danger" onPress={() => setResetConfirm(true)}>
              <Icon icon={Trash2} size={16} color={tw.white} />
              <ButtonText variant="danger">Reset</ButtonText>
            </Button>
          </Row>
        </View>
      </View>

      <View style={[section, { paddingHorizontal: 24, paddingVertical: 20 }]}>
        <T
          accessibilityRole="header"
          style={[type.sm, { marginBottom: 12, fontWeight: '600', color: p.heading }]}
        >
          About Taskify
        </T>
        {/* text-xs leading-relaxed: 12 x 1.625 = 19.5; the source's line breaks are white space, collapsed as HTML does */}
        <T style={[type.xs, { lineHeight: 19.5, color: p.muted }]}>
          Taskify is a professional task and project management dashboard built with React, TypeScript, and
          Tailwind CSS. It demonstrates real-world frontend architecture including state management with
          Zustand, persistent local storage, dark mode, responsive design, filtering, sorting, and modular
          component design.
        </T>
        <T style={[type.xs, { marginTop: 12, color: tw.slate400 }]}>Version 1.0.0</T>
      </View>
    </Screen>
  );
}
