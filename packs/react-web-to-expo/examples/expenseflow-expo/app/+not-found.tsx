// routing.06: App.jsx's catch-all `<Route path="*" element={<h2>Page coming soon!</h2>} />`, inside the same layout.
import { Text } from 'react-native';
import { Shell } from '../src/components/Shell';
import { font } from '../src/theme';

export default function NotFound() {
  return (
    <Shell>
      <Text accessibilityRole="header" style={font(24, 700)}>Page coming soon!</Text>
    </Shell>
  );
}
