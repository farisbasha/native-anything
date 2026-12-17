// routing.01: the module route of the registry (core/modules/registry.ts), behind App.tsx ModuleGuard.
import { ModuleGuard } from '../../src/app/ModuleGuard';
import { Dashboard } from '../../src/features/dashboard/Dashboard';

export default function Route() {
  return (
    <ModuleGuard id="dashboard">
      <Dashboard />
    </ModuleGuard>
  );
}
