import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useAuth } from '../src/state/auth';
import { Register } from '../src/screens/Auth';

export default function RegisterRoute() {
  const { user } = useAuth();
  const [signedInAtOpen] = useState(!!user);
  if (signedInAtOpen) return <Redirect href="/" />;
  return <Register />;
}
