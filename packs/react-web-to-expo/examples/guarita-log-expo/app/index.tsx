import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, C, H1, Page, T } from '../src/ui';

// Port of src/pages/Home.tsx, empty-storage branch only ("Nenhum registro encontrado"): the app has no data in the states.
export default function Home() {
  const router = useRouter();
  return (
    <Page>
      {/* <header className="text-center mb-8">: h1 36/40 extrabold tracking-tight (-0.025em = -0.9), p 12/16 semibold tracking-widest (0.1em = 1.2) uppercase, mt-4 */}
      <View style={{ alignItems: 'center', marginBottom: 32 }}>
        <H1 style={{ fontWeight: '800', letterSpacing: -0.9, textAlign: 'center' }}>GuaritaLog</H1>
        <T style={{ marginTop: 16, fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 1.2, textTransform: 'uppercase', color: C.blue500, textAlign: 'center' }}>
          Passagem de Plantão
        </T>
      </View>
      {/* bg-gray-800 p-4 rounded-lg mb-4, as wide as its widest child */}
      <View style={{ backgroundColor: C.gray800, padding: 16, borderRadius: 8, marginBottom: 16 }}>
        <T accessibilityRole="header" style={{ fontSize: 24, lineHeight: 32, fontWeight: '700' }}>
          Último vigilante registrado:
        </T>
        <T>Nenhum registro encontrado</T>
      </View>
      {/* flex flex-col gap-3 mt-2; each button mt-4 w-full */}
      <View style={{ marginTop: 8, rowGap: 12 }}>
        <Button label="Nova Ocorrência" bg={C.blue500} px={24} style={{ marginTop: 16 }} onPress={() => router.push('/new-shift')} />
        <Button label="Histórico" bg={C.blue500} px={24} style={{ marginTop: 16 }} onPress={() => router.push('/history')} />
      </View>
    </Page>
  );
}
