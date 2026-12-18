// routing.01: the module route of the registry (core/modules/registry.ts), behind App.tsx ModuleGuard.
import { ModuleGuard } from '../../src/app/ModuleGuard';
import { Settings } from '../../src/features/settings/Settings';

export default function Route() {
  return (
    <ModuleGuard id="settings">
      <Settings />
    </ModuleGuard>
  );
}
