// Port of App.tsx Guard: a session is required for every workspace route; the login page is the way in (routing.06).
import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { useWorkspace } from '../../src/app/context';
import { Failure, Loading } from '../../src/components/shared';

export default function Guard() {
  const { identity, ready, sessionError, retrySession } = useWorkspace();
  if (sessionError !== null)
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Failure error={sessionError} retry={retrySession} />
      </View>
    );
  if (!ready) return <Loading />;
  if (!identity) return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
