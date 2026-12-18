// routing.01: the module route of the registry (core/modules/registry.ts), behind App.tsx ModuleGuard.
import { ModuleGuard } from '../../src/app/ModuleGuard';
import { Users } from '../../src/features/users/Users';

export default function Route() {
  return (
    <ModuleGuard id="users">
      <Users />
    </ModuleGuard>
  );
}
