import { TextInput, View } from 'react-native';

import { records } from '../src/data';
import { bold, C, card, H1, kg, muted, Page, T } from '../src/ui';

// Port of src/pages/RecordsPage.tsx. The sort <select> is a combobox the accessibility tree calls a text box without a name: a
// read-only TextInput whose placeholder is the selected option.
const box = {
  height: 40,
  paddingVertical: 0,
  paddingHorizontal: 10,
  borderWidth: 1,
  borderColor: C.border,
  borderRadius: 8,
  backgroundColor: C.bg,
  color: C.text,
  fontSize: 16,
} as const;

export default function Records() {
  const list = records();
  return (
    <Page>
      <H1>Personal records</H1>
      <T style={[muted, { marginTop: 16 }]}>Heaviest weight per exercise, counting completed exercises only.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 8, rowGap: 8, marginTop: 16 }}>
        <TextInput placeholder="Search…" placeholderTextColor="#757575" style={[box, { width: 251 }]} />
        <TextInput
          accessibilityLabel=""
          // not editable={false}: Android then says it is disabled, and the select is not
          showSoftInputOnFocus={false}
          caretHidden
          placeholder="Heaviest first"
          placeholderTextColor={C.text}
          style={[box, { width: 139 }]}
        />
      </View>
      <View style={{ marginTop: 10, rowGap: 10 }}>
        {list.map((r, i) => (
          <View
            key={r.exerciseName}
            style={[card, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 8, rowGap: 8 }]}
          >
            <T style={{ flexShrink: 1 }}>
              {i === 0 ? '🥇 ' : ''}
              <T style={bold}>{r.exerciseName}</T>
              <T style={muted}> · logged {r.timesLogged}×</T>
            </T>
            {r.maxWeightKg > 0 ? <T>{kg(r.maxWeightKg)}</T> : <T style={muted}>body weight</T>}
          </View>
        ))}
      </View>
    </Page>
  );
}
