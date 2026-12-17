// The original's catch-all route (`path="*"`, App.jsx NotFound) inside the layout (routing.01).
import { Shell, goBack } from '../src/components/Shell';
import { Btn, EmptyState } from '../src/components/ui';

export default function NotFound() {
  return (
    <Shell>
      <EmptyState
        icon="🧭"
        title="Page not found"
        message="The page you're looking for doesn't exist."
        action={<Btn label="Go to dashboard" variant="primary" link onPress={() => goBack('/')} />}
      />
    </Shell>
  );
}
