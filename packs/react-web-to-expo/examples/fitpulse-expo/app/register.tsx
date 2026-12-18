// <Route path="/register" element={user ? <Navigate to="/" /> : <Register />} /> (routing.06)
import { Redirect } from 'expo-router';
import { useAuth } from '../src/lib/auth';
import { Register } from '../src/pages/Auth';

export default function RegisterRoute() {
  const { user } = useAuth();
  return user ? <Redirect href="/" /> : <Register />;
}
