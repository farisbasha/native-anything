import { useStore } from '../../src/state/store';
import { Profile } from '../../src/screens/Account';

// ProfilePage of App.jsx
export default function ProfilePage() {
  const { bookings, wish, points } = useStore();
  return (
    <Profile
      stats={[
        { label: 'Trips booked', value: bookings.length },
        { label: 'Saved stays', value: wish.length },
        { label: 'Nest points', value: points },
      ]}
    />
  );
}
