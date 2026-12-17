import type { StoragePort } from './model';
import { DATA_KEY } from './demo';
import type { DemoAuthProvider } from './model';
import { can } from './model';

// Separate tab-scoped data from normal demo data and other Pages projects.
export function publicDemoStorage(storage: StoragePort, pathname: string): StoragePort {
  const path = pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  const prefix = 'general-admin.public-demo.v1:' + encodeURIComponent(path) + ':';
  return {
    getItem: (key) => storage.getItem(prefix + key),
    setItem: (key, value) => storage.setItem(prefix + key, value),
    removeItem: (key) => storage.removeItem(prefix + key),
  };
}
export async function resetPublicDemoData(
  storage: StoragePort,
  auth: DemoAuthProvider,
): Promise<void> {
  if (!can(await auth.getSession(), 'users:write')) throw new Error('forbidden');
  storage.removeItem(DATA_KEY);
}
