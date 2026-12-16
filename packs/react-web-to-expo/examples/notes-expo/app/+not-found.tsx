import { Redirect } from 'expo-router';

// web: `<Route path="*" element={<Navigate to="/" replace />} />`
export default function NotFound() {
  return <Redirect href="/" />;
}
