import { Pressable, StyleSheet, Text, View } from 'react-native';

import { base } from '../theme';

export function TopBar({ onHome }: { onHome: () => void }) {
  return (
    <View style={s.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel="数学练习乐园" style={s.brand} onPress={onHome}>
        <View style={s.mark} importantForAccessibility="no-hide-descendants">
          <Text style={s.markText}>✦</Text>
        </View>
        <Text style={s.brandText}>数学练习乐园</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={[base.smallButton, { alignSelf: 'auto' }]} onPress={onHome}>
        <Text style={base.smallButtonText}>回首页</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 8,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  mark: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#dff0ff',
  },
  markText: { color: '#1e6bb8', fontSize: 17, fontWeight: '800' },
  brandText: { color: '#26364f', fontSize: 17, fontWeight: '800' },
});

