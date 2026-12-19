import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useAuth } from '../src/state/auth';
import { Login } from '../src/screens/Auth';

// <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />: a visit while signed in goes home (routing.06)
export default function LoginRoute() {
  const { user } = useAuth();
  const [signedInAtOpen] = useState(!!user);
  if (signedInAtOpen) return <Redirect href="/" />;
  return <Login />;
}
