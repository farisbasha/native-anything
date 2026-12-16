import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PracticeSession } from '../components/PracticeSession';
import type { MathQuestion } from '../types/question';
import { getQuestionsByIds } from '../utils/practice';
import { getActiveWrongQuestionIds, getWrongQuestionRecords } from '../utils/storage';
import { base, color } from '../theme';

// Not ported: the print sheet (window.print has no native equivalent; use expo-print if wanted)
// and the "导出PDF/打印" button that triggers it.
export function MistakeReviewPage({ onExit }: { onExit: () => void }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [practiceQuestion, setPracticeQuestion] = useState<MathQuestion | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey re-reads storage
  const wrongQuestions = useMemo(() => getQuestionsByIds(getActiveWrongQuestionIds()), [refreshKey]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey re-reads storage
  const records = useMemo(() => getWrongQuestionRecords(), [refreshKey]);

  if (practiceQuestion) {
    const back = () => {
      setPracticeQuestion(null);
      setRefreshKey((v) => v + 1);
    };
    return (
      <PracticeSession
        title="错题再练"
        questions={[practiceQuestion]}
        mode="mistake"
        category={practiceQuestion.type}
        onExit={back}
        onFinished={back}
        exitLabel="回错题页"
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
          <Text style={base.eyebrow}>错题再练</Text>
          <Text style={[base.h1, { marginBottom: 0 }]} accessibilityRole="header">
            把容易混的题再练稳
          </Text>
        </View>
      </View>

      {wrongQuestions.length === 0 ? (
        <View style={[base.panel, s.empty]}>
          <View style={s.icon}>
            <Text style={s.iconText}>✓</Text>
          </View>
          <Text style={s.h2} accessibilityRole="header">
            现在没有待练错题
          </Text>
          <Text style={s.p}>完成练习后，需要再想一想的题会来到这里。</Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {wrongQuestions.map((q) => {
            const record = records.find((r) => r.questionId === q.id);
            return (
              <View key={q.id} style={s.row}>
                <View style={s.tag}>
                  <Text style={s.tagText}>{q.type}</Text>
                </View>
                <Text style={s.rowTitle}>{q.question}</Text>
                <Text style={s.rowNote}>已经记录 {record?.mistakeCount ?? 1} 次，慢慢来。</Text>
                <Pressable accessibilityRole="button" style={base.primaryButton} onPress={() => setPracticeQuestion(q)}>
                  <Text style={base.primaryButtonText}>再练一次</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { gap: 20, marginBottom: 24, alignItems: 'flex-start' },
  empty: { padding: 34, alignItems: 'center' },
  icon: {
    width: 74,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    borderRadius: 8,
    backgroundColor: '#fff4c7',
  },
  iconText: { color: '#7a5a0d', fontSize: 40 },
  h2: { marginBottom: 19.92, color: color.ink, fontSize: 24, fontWeight: '700' },
  p: { color: color.ink, fontSize: 16, textAlign: 'center' },
  row: {
    gap: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: color.panelBorder,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
  },
  tag: {
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },
  tagText: { color: '#3f5a74', fontSize: 18, fontWeight: '800' },
  rowTitle: { color: '#25374f', fontSize: 27, fontWeight: '700' },
  rowNote: { color: color.soft, fontSize: 18 },
});
