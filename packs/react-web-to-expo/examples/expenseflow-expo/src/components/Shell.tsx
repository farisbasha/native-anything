// Port of App.jsx's `.app-layout`: the sidebar (an icon rail below 700 px) beside `<main>`, both in one scrolling document.
// The rail is not fixed: `.app-layout` is a flex row with `min-height: 100vh` (24-27), so the rail is as tall as the page and
// "Settings" (`.sidebar-bottom`, `margin-top: auto`, 92-94) sits at the bottom of the document. stack.08: one vertical ScrollView.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  FileText,
  IndianRupee,
  LayoutDashboard,
  Repeat,
  Settings,
  Tags,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { C, L } from '../theme';

const menuItems: { label: string; path: string; icon: LucideIcon }[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Transactions', path: '/transactions', icon: ArrowLeftRight },
  { label: 'Budgets', path: '/budgets', icon: Wallet },
  { label: 'Analytics', path: '/analytics', icon: ChartNoAxesCombined },
  { label: 'Savings Goals', path: '/goals', icon: Target },
  { label: 'Recurring Payments', path: '/recurring', icon: Repeat },
  { label: 'Categories', path: '/categories', icon: Tags },
  { label: 'Reports', path: '/reports', icon: FileText },
];

/** NavLink's rule (routing.12): `end` is an exact match, otherwise the path or a sub-path. */
function isActive(pathname: string, path: string, end: boolean): boolean {
  if (end) return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

function NavItem({ path, icon: Icon, end }: { path: string; icon: LucideIcon; end: boolean }) {
  const pathname = usePathname();
  const active = isActive(pathname, path, end);
  return (
    // a11y.07: a NavLink; its label `<span>` is `display: none` below 700 px (404-409), so the link has no visible text and no name.
    // No accessibilityState: aria-current is not a state in React Native (a11y.07, a11y.09).
    <Pressable
      accessibilityRole="link"
      onPress={() => router.navigate(path as never)}
      style={{
        // .nav-item (75-84) with the 700 px rule (411-414): flex, centred, padding 13px 8px, radius 9
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        paddingHorizontal: 8,
        borderRadius: 9,
        backgroundColor: active ? C.activeBg : undefined, // .nav-item.active (86-90)
      }}
    >
      <Icon size={19} color={active ? C.brand : C.navText} />
    </Pressable>
  );
}

export function Sidebar() {
  return (
    <View
      style={{
        // .sidebar (29-36) with the 700 px rule (394-396): 65 wide (border included), padding 20px 8px, white, 1px right border
        width: L.railWidth,
        backgroundColor: C.white,
        borderRightWidth: 1,
        borderRightColor: C.sidebarBorder,
        paddingVertical: L.railPadV,
        paddingHorizontal: L.railPadH,
      }}
    >
      {/* .brand (38-43, 399-402): centred, margin-bottom 35; the h2 is display: none */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 35 }}>
        {/* .brand-icon (51-59): 39 x 39, radius 11, grid centred */}
        <View style={{ width: 39, height: 39, borderRadius: 11, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
          <IndianRupee size={22} color={C.white} />
        </View>
      </View>
      {/* nav (69-73): column, gap 7 */}
      <View style={{ gap: 7 }}>
        {menuItems.map((item) => (
          <NavItem key={item.path} path={item.path} icon={item.icon} end={item.path === '/'} />
        ))}
      </View>
      {/* .sidebar-bottom (92-94): margin-top auto; .profile is display: none (407) */}
      <View style={{ marginTop: 'auto' }}>
        <NavItem path="/settings" icon={Settings} end={false} />
      </View>
    </View>
  );
}

/**
 * The page: rail + main in one ScrollView; `overlay` is drawn over the whole app area (a `position: fixed; inset: 0` dialog covers the
 * rail too), as an absolutely placed view in the same screen, not a `Modal` (routing.md, "Modal hides the page"; stack.09).
 */
export function Shell({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.pageBg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', flexGrow: 1 }}>
          <Sidebar />
          {/* .main-content (131-135, 421-423): flex 1, min-width 0, padding 22px 13px */}
          <View style={{ flex: 1, minWidth: 0, paddingVertical: L.mainPadV, paddingHorizontal: L.mainPadH }}>{children}</View>
        </View>
      </ScrollView>
      {overlay}
    </View>
  );
}
