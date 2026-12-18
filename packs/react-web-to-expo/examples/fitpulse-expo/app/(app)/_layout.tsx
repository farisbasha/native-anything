// <Route element={<Protected><Shell /></Protected>}> with its children (routing.03, routing.12).
// The web's Protected redirects to /login and the login page navigates back to `state.from`; both land on this route with
// the user set in the same render, before the store has loaded (Body's weight field starts at 75, History's lift is
// unset). Drawing the login page in place gives the port that same order; the URL is not compared (PORT-LOG, "routing").
import { Slot } from 'expo-router';
import { useAuth } from '../../src/lib/auth';
import { Login } from '../../src/pages/Auth';
import Layout from '../../src/components/Layout';

export default function Protected() {
  const { user } = useAuth();
  if (!user) return <Login inline />;
  return (
    <Layout>
      <Slot />
    </Layout>
  );
}
