// <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} /> (routing.06)
import { Redirect } from 'expo-router';
import { useAuth } from '../src/lib/auth';
import { Login } from '../src/pages/Auth';

export default function LoginRoute() {
  const { user } = useAuth();
  return user ? <Redirect href="/" /> : <Login />;
}
