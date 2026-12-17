import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, C, H1, Page, T } from '../src/ui';

// Port of src/pages/History.tsx, empty-storage branch only: the app has no data in the states.
export default function History() {
  const router = useRouter();
  return (
    <Page>
      <H1 style={{ marginBottom: 16 }}>Histórico</H1>
      {/* <div className="w-full mt-4"> */}
      <View style={{ alignSelf: 'stretch', marginTop: 16 }}>
        <T>Nenhum registro encontrado!</T>
      </View>
      <Button label="Voltar ao início" bg={C.gray600} px={16} onPress={() => router.navigate('/')} />
    </Page>
  );
}
