// App.tsx: <Route path="*" element={<StatusPage />} /> inside the Guard (routing.06).
import { Redirect } from 'expo-router';
import { useWorkspace } from '../src/app/context';
import { NotFoundPage } from '../src/app/ModuleGuard';

export default function NotFound() {
  const { identity, ready } = useWorkspace();
  if (!ready) return null;
  if (!identity) return <Redirect href="/login" />;
  return <NotFoundPage />;
}
