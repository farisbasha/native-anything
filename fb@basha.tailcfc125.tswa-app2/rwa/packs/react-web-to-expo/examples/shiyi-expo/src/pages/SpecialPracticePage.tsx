import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryCard } from '../components/CategoryCard';
import { PracticeSession } from '../components/PracticeSession';
import { specialPracticeTypes } from '../data/questions';
import type { QuestionType } from '../types/question';
import { reseed } from '../determinism';
import { getQuestionsByType } from '../utils/practice';
import { type accent, base } from '../theme';

const categoryMeta: Record<QuestionType, { icon: string; accent: keyof typeof accent }> = {
  '20以内加法': { icon: '+', accent: 'blue' },
  '20以内减法': { icon: '-', accent: 'green' },
  '100以内数的认识': { icon: '10', accent: 'yellow' },
  大小比较: { icon: '>', accent: 'pink' },
  '100以内简单加减': { icon: '=', accent: 'mint' },
  人民币: { icon: '¥', accent: 'mint' },
  找规律: { icon: '◇', accent: 'lavender' },
  观察物体: { icon: '◉', accent: 'blue' },
  有趣的图形: { icon: '▲', accent: 'yellow' },
  解决问题: { icon: '?', accent: 'pink' },
};

export function SpecialPracticePage({ onExit }: { onExit: () => void }) {
  const [selectedType, setSelectedType] = useState<QuestionType | null>(null);
  const practiceQuestions = useMemo(
    () => (selectedType ? getQuestionsByType(selectedType, 10) : []),
    [selectedType],
  );

  if (selectedType) {
    return (
      <PracticeSession
        title="专项练习"
        questions={practiceQuestions}
        mode="special"
        category={selectedType}
        onExit={() => setSelectedType(null)}
        exitLabel="选别的题型"
      />
    );
  }

  return (
    <View style={base.page}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" style={base.smallButton} onPress={onExit}>
          <Text style={base.smallButtonText}>回首页</Text>
        </Pressable>
        <View>
          <Text style={base.eyebrow}>专项练习</Text>
          <Text style={[base.h1, { marginBottom: 0 }]} accessibilityRole="header">
            选一个今天想练的题型
          </Text>
        </View>
      </View>
      <View style={{ gap: 18 }}>
        {specialPracticeTypes.map((type) => (
          <CategoryCard
            key={type}
            title={type}
            icon={categoryMeta[type].icon}
            accentName={categoryMeta[type].accent}
            onSelect={(type) => {
              reseed();
              setSelectedType(type);
            }}
          />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({ head: { gap: 20, marginBottom: 24, alignItems: 'flex-start' } });
