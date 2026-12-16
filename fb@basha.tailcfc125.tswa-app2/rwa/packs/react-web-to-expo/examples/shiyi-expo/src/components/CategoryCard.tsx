import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { QuestionType } from '../types/question';
import { accent, shadow } from '../theme';

interface Props {
  title: QuestionType;
  icon: string;
  accentName: keyof typeof accent;
  onSelect: (type: QuestionType) => void;
}

export function CategoryCard({ title, icon, accentName, onSelect }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[s.card, { backgroundColor: accent[accentName] }]}
      onPress={() => onSelect(title)}
    >
      <View style={s.icon} importantForAccessibility="no-hide-descendants">
        <Text style={s.iconText}>{icon}</Text>
      </View>
      <Text style={s.label}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    minHeight: 152,
    padding: 24,
    borderRadius: 8,
    ...shadow,
  },
  icon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.76)',
  },
  iconText: { color: '#25374f', fontSize: 25, fontWeight: '900' },
  label: { flexShrink: 1, color: '#25374f', fontSize: 25, lineHeight: 31.25, fontWeight: '800' },
});
