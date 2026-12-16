import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { Button, C, H1, Page, T } from '../src/ui';

// src/data/equipment.ts, unchanged (id and name; `checked` is state here).
const DEFAULT_EQUIPMENT = [
  { id: 'revolver', name: 'Revólveres cal.38 (3)' },
  { id: 'ammo', name: 'Munições (32)' },
  { id: 'plates', name: 'Placas balísticas (3 pares)' },
  { id: 'tonfa', name: 'Tonfas (3)' },
  { id: 'flashlight', name: 'Lanterna (1)' },
  { id: 'logbook', name: 'Livro de ocorrências (1)' },
  { id: 'phone', name: 'Celular corporativo (1)' },
];

const field = {
  backgroundColor: C.gray700,
  borderRadius: 8,
  padding: 12,
  color: C.white,
  fontSize: 16,
} as const;

// Port of src/pages/NewShift.tsx. Saving a record is not ported (no storage, no data); the two validations are.
export default function NewShift() {
  const router = useRouter();
  const [guardName, setGuardName] = useState('');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');

  const submit = () => {
    if (!guardName) {
      Alert.alert('Digite seu nome');
      return;
    }
    if (DEFAULT_EQUIPMENT.some((item) => !checked[item.id]) && notes.trim() === '') {
      Alert.alert('Algum item não foi conferido. Descreva a ocorrência no campo de observações.');
      return;
    }
    router.navigate('/');
  };

  return (
    <Page>
      <H1>Nova Ocorrência</H1>
      {/* <div className="mt-2"> around an input of its default width: 244 dp in the web tree (x 70 to 314) */}
      <View style={{ marginTop: 8 }}>
        <TextInput
          accessibilityLabel="Seu nome"
          placeholder="Seu nome"
          placeholderTextColor={C.gray400}
          value={guardName}
          onChangeText={setGuardName}
          style={{ ...field, width: 244, height: 48, paddingVertical: 0, textAlign: 'center', textAlignVertical: 'center' }}
        />
      </View>
      {/* <div><ul className="bg-gray-800 p-4 rounded-lg w-full mt-4">: as wide as the widest li; li flex items-center gap-2 py-2 */}
      <View style={{ backgroundColor: C.gray800, padding: 16, borderRadius: 8, marginTop: 16 }}>
        {DEFAULT_EQUIPMENT.map((item) => (
          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, paddingVertical: 8 }}>
            {/* native checkbox: 13 x 13, accessible name "on" (the web tree's name for an unlabelled checkbox) */}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel="on"
              accessibilityState={{ checked: !!checked[item.id] }}
              onPress={() => setChecked((c) => ({ ...c, [item.id]: !c[item.id] }))}
              style={{
                width: 13,
                height: 13,
                borderRadius: 2,
                borderWidth: 1,
                borderColor: '#767676',
                backgroundColor: checked[item.id] ? C.blue600 : C.white,
              }}
            />
            <T>{item.name}</T>
          </View>
        ))}
      </View>
      {/* <div className="w-full mt-4"> holding the textarea (inline-block: the web div is 7 dp taller than the 96 dp textarea) */}
      <View style={{ alignSelf: 'stretch', marginTop: 16, height: 103 }}>
        <TextInput
          accessibilityLabel="Ocorrências/Observações"
          placeholder="Ocorrências/Observações"
          placeholderTextColor={C.gray400}
          multiline
          value={notes}
          onChangeText={setNotes}
          style={{ ...field, height: 96, textAlignVertical: 'top' }}
        />
      </View>
      <View style={{ flexDirection: 'row', columnGap: 8, alignSelf: 'stretch', marginTop: 16 }}>
        <Button label="Voltar" bg={C.gray600} px={16} style={{ flex: 1 }} onPress={() => router.navigate('/')} />
        <Button label="Confirmar" bg={C.blue600} px={16} bold style={{ flex: 2 }} onPress={submit} />
      </View>
    </Page>
  );
}
