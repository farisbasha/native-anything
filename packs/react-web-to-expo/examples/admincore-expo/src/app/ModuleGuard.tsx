// Port of App.tsx ModuleGuard and StatusPage: a module route shows its page only when the module is enabled and allowed.
import type { ReactNode } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { homePath, moduleAccess, modules } from '../core/modules/registry';
import type { ModuleId } from '../core/modules/registry';
import { useModuleScope } from './useModuleScope';
import { StatusPage } from '../components/shared';
import { WorkspaceScreen } from '../components/Layout';

export function NotFoundPage({ denied = false, empty = false }: { denied?: boolean; empty?: boolean }) {
  const scope = useModuleScope();
  const router = useRouter();
  const home = homePath(modules, scope);
  return (
    <WorkspaceScreen>
      <StatusPage
        titleKey={empty ? 'noModules' : denied ? 'accessDenied' : 'pageMissing'}
        descKey={empty ? 'noModulesDesc' : denied ? 'accessDesc' : 'missingDesc'}
        home={home !== null ? () => router.navigate(home as never) : null}
      />
    </WorkspaceScreen>
  );
}

export function ModuleGuard({ id, children }: { id: ModuleId; children: ReactNode }) {
  const scope = useModuleScope();
  const module = modules.find((item) => item.id === id)!;
  const access = moduleAccess(module, scope);
  if (access === 'allowed') return <>{children}</>;
  if (module.path === '/') {
    const home = homePath(modules, scope);
    return home !== null && home !== '/' ? <Redirect href={home as never} /> : <NotFoundPage empty />;
  }
  return <NotFoundPage denied={access === 'forbidden'} />;
}
