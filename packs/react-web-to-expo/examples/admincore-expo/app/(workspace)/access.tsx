// routing.01: the module route of the registry (core/modules/registry.ts), behind App.tsx ModuleGuard.
import { ModuleGuard } from '../../src/app/ModuleGuard';
import { AccessPage } from '../../src/features/access/Access';

export default function Route() {
  return (
    <ModuleGuard id="access">
      <AccessPage />
    </ModuleGuard>
  );
}
