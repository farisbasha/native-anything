import { StyleSheet, Text, View } from 'react-native';

import type { QuestionVisual as Visual } from '../types/question';
import { PinyinText } from './PinyinText';

export function QuestionVisual({ visual }: { visual: Visual }) {
  return (
    <View style={s.box} accessibilityLabel={visual.caption ?? '题目图形'}>
      {visual.caption ? (
        <View style={{ marginBottom: 16 }}>
          <PinyinText text={visual.caption} size={18} weight="800" textColor="#52677f" />
        </View>
      ) : null}
      <View style={{ gap: 14 }}>
        {visual.rows.map((row, r) => (
          <View key={`${row.join('-')}-${r}`} style={s.row}>
            {row.map((item, i) => (
              <View key={`${item}-${i}`} style={s.item}>
                <Text style={s.itemText}>{item}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    marginBottom: 24,
    padding: 22,
    borderWidth: 2,
    borderColor: '#e5edf5',
    borderRadius: 8,
    backgroundColor: '#fbfdff',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  item: {
    minWidth: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    elevation: 3,
  },
  itemText: { color: '#243042', fontSize: 56, lineHeight: 56, fontWeight: '900' },
});
