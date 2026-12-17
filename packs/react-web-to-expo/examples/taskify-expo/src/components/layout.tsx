// Port of components/layout/Header.tsx, Sidebar.tsx and components/ui/Toast.tsx.
import { type Href, usePathname, useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle,
  CheckSquare,
  FolderKanban,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
  Zap,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppStore } from '../store';
import { tw, type, usePalette } from '../theme';
import type { Toast as ToastType } from '../types';
import { Button, Icon, T } from '../ui';

/**
 * `<header class="sticky top-0 h-16 border-b bg-white/95 px-4">`, outside the page's ScrollView so it stays on top when the page scrolls
 * (stack.08). At phone width only the `sm:hidden` "Create new" icon button is drawn, not "New Task" / "New Project" (tw.09).
 */
export function Header({
  title,
  onNewTask,
  onNewProject,
}: {
  title: string;
  onNewTask?: () => void;
  onNewProject?: () => void;
}) {
  const p = usePalette();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  const onCreate = onNewTask || onNewProject;
  return (
    <View
      style={{
        height: 64,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: p.border,
        backgroundColor: p.header,
        paddingHorizontal: 16,
        zIndex: 30,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12, flexShrink: 1 }}>
        <Button label="Open sidebar" variant="ghost" size="icon" onPress={() => setSidebarOpen(true)}>
          <Icon icon={Menu} size={20} color={p.ghost} />
        </Button>
        <T
          accessibilityRole="header"
          style={[type.lg, { fontWeight: '600', color: p.heading, flexShrink: 1 }]}
        >
          {title}
        </T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
        {onCreate ? (
          <Button label="Create new" size="icon" onPress={onCreate}>
            <Icon icon={Plus} size={16} color={tw.white} />
          </Button>
        ) : null}
        <Button
          label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          variant="ghost"
          size="icon"
          onPress={toggleTheme}
        >
          <Icon icon={theme === 'light' ? Moon : Sun} size={16} color={p.ghost} />
        </Button>
      </View>
    </View>
  );
}

const navItems: { to: string; icon: LucideIcon; label: string }[] = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/tasks', icon: CheckSquare, label: 'All Tasks' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
];

/** NavLink: active when the path matches (`end` for "/", prefix otherwise, as react-router does), routing.12. */
function NavItem({ to, icon, label, end }: { to: string; icon: LucideIcon; label: string; end?: boolean }) {
  const p = usePalette();
  const pathname = usePathname();
  const router = useRouter();
  const isActive = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
  const fg = isActive ? p.navActiveFg : p.ghost;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={isActive ? { selected: true } : undefined}
      // The web's overlay stays open after a link (sidebarOpen lives in the store and no link closes it); same here.
      onPress={() => router.navigate(to as Href)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        columnGap: 12,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: isActive ? p.navActiveBg : undefined,
      }}
    >
      <Icon icon={icon} size={16} color={fg} />
      <T style={[type.sm, { fontWeight: '500', color: fg }]}>{label}</T>
    </Pressable>
  );
}

/** `<aside class="w-64 flex-col border-r bg-white">` in the mobile overlay (`fixed inset-0 z-40`, backdrop black/40). */
export function SidebarOverlay() {
  const p = usePalette();
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  if (!sidebarOpen) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 40, flexDirection: 'row' }]}>
      <Pressable
        aria-hidden
        accessible={false}
        onPress={() => setSidebarOpen(false)}
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.4)' }]}
      />
      <View
        style={{
          width: 256,
          height: '100%',
          borderRightWidth: 1,
          borderRightColor: p.border,
          backgroundColor: p.surface,
        }}
      >
        {/* Logo: h-16 px-5 border-b */}
        <View
          style={{
            height: 64,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            borderBottomWidth: 1,
            borderBottomColor: p.divider,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
            <View
              style={{
                width: 32,
                height: 32,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                backgroundColor: tw.indigo600,
              }}
            >
              <Icon icon={Zap} size={16} color={tw.white} />
            </View>
            {/* text-base font-bold tracking-tight: -0.025em x 16 = -0.4 (text.08) */}
            <T style={[type.base, { fontWeight: '700', letterSpacing: -0.4, color: p.heading }]}>Taskify</T>
          </View>
          <Button label="Close sidebar" variant="ghost" size="icon" onPress={() => setSidebarOpen(false)}>
            <Icon icon={X} size={16} color={p.ghost} />
          </Button>
        </View>
        {/* nav: flex-1 space-y-1 px-3 py-4 (rowGap 4); "Menu" mb-2 replaces its space-y margin, so 4 more here px-3 text-[10px] semibold uppercase tracking-widest (0.1em = 1) */}
        <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 16, rowGap: 4 }}>
          <T
            style={[
              type.xs10,
              {
                marginBottom: 4,
                paddingHorizontal: 12,
                fontWeight: '600',
                textTransform: 'uppercase',
                letterSpacing: 1,
                color: tw.slate400,
              },
            ]}
          >
            Menu
          </T>
          {navItems.map((item) => (
            <NavItem key={item.to} {...item} end={item.to === '/'} />
          ))}
        </View>
        <View
          style={{ borderTopWidth: 1, borderTopColor: p.divider, paddingHorizontal: 12, paddingVertical: 16 }}
        >
          <NavItem to="/settings" icon={Settings} label="Settings" />
        </View>
      </View>
    </View>
  );
}

const toastConfig = {
  success: {
    icon: CheckCircle,
    border: '#b9f8cf',
    bg: tw.green50,
    iconFg: tw.green600,
    title: '#0d542b',
    msg: tw.green700,
  },
  error: {
    icon: AlertCircle,
    border: tw.red200,
    bg: tw.red50,
    iconFg: tw.red600,
    title: '#82181a',
    msg: tw.red700,
  },
  warning: {
    icon: AlertTriangle,
    border: '#fff085',
    bg: '#fefce8',
    iconFg: '#d08700',
    title: '#733e0a',
    msg: tw.yellow700,
  },
  info: {
    icon: Info,
    border: '#bedbff',
    bg: tw.blue50,
    iconFg: tw.blue600,
    title: '#1c398e',
    msg: tw.blue700,
  },
};

function ToastItem({ toast }: { toast: ToastType }) {
  const removeToast = useAppStore((s) => s.removeToast);
  const c = toastConfig[toast.type];
  return (
    <View
      accessibilityRole="alert"
      style={{
        width: 320,
        flexDirection: 'row',
        alignItems: 'flex-start',
        columnGap: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.bg,
        padding: 16,
      }}
    >
      <View style={{ marginTop: 2 }}>
        <Icon icon={c.icon} size={16} color={c.iconFg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={[type.sm, { fontWeight: '600', color: c.title }]}>{toast.title}</T>
        {toast.message ? <T style={[type.xs, { marginTop: 2, color: c.msg }]}>{toast.message}</T> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        onPress={() => removeToast(toast.id)}
        style={{ borderRadius: 6, padding: 2, opacity: 0.7 }}
      >
        <Icon icon={X} size={14} color={c.iconFg} />
      </Pressable>
    </View>
  );
}

/** `fixed bottom-4 right-4 z-[100] flex-col gap-2`; toasts leave after 4 s (store). */
export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', bottom: 16, right: 16, zIndex: 100, rowGap: 8 }}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </View>
  );
}
