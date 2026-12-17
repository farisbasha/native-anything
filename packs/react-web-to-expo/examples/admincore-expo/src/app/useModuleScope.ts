import { config, useWorkspace } from './context';
import type { ModuleScope } from '../core/modules/registry';

export function useModuleScope(): ModuleScope {
  const { identity, providerMode } = useWorkspace();
  return { enabled: config.enabledModules, identity, mode: providerMode };
}
