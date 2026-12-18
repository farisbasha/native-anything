// routing.01: the module route of the registry (core/modules/registry.ts), behind App.tsx ModuleGuard.
import { ModuleGuard } from '../../src/app/ModuleGuard';
import { ActivityPage } from '../../src/features/activity/Activity';

export default function Route() {
  return (
    <ModuleGuard id="activity">
      <ActivityPage />
    </ModuleGuard>
  );
}
