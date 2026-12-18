// App.jsx ProfilePage: the profile with the store's three numbers.
import { useStore } from '../../src/lib/store';
import { Profile } from '../../src/pages/Account';

export default function ProfilePage() {
  const s = useStore();
  return <Profile stats={[{ label: 'Workouts', value: s.sessions.length }, { label: 'PRs', value: Object.keys(s.prs).length }, { label: 'Day streak', value: s.streak }]} />;
}
