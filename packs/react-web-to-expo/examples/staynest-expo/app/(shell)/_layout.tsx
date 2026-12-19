// <Route element={<Protected><Shell /></Protected>}>: the signed-in pages share the layout (sidebar, top bar), routing.03 and .12.
import { Redirect, Slot, usePathname } from 'expo-router';
import { useAuth } from '../../src/state/auth';
import { Shell } from '../../src/screens/Layout';

export default function ShellLayout() {
  const { user, from } = useAuth();
  const pathname = usePathname();
  if (!user) {
    // Protected: <Navigate to="/login" replace state={{ from: loc.pathname }} />
    from.current = pathname;
    return <Redirect href="/login" />;
  }
  return (
    <Shell>
      <Slot />
    </Shell>
  );
}
