import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MathQuestion, PracticeMode, QuestionType } from '../types/question';
import { formatDuration, getResultMessage } from '../utils/practice';
import { markWrongQuestionMastered, savePracticeRecord, saveWrongQuestion } from '../utils/storage';
import { base, color } from '../theme';
import { PinyinText } from './PinyinText';
import { QuestionVisual } from './QuestionVisual';

interface Props {
  title: string;
  questions: MathQuestion[];
  mode: PracticeMode;
  category?: QuestionType;
  onExit: () => void;
  onFinished?: () => void;
  exitLabel?: string;
}

interface Result {
  correctCount: number;
  durationSeconds: number;
}

const correctMessages = ['答对啦，继续保持！', '很好，这一步想清楚了！', '漂亮，再来一题！'];

export function PracticeSession({ title, questions, mode, category, onExit, onFinished, exitLabel = '回首页' }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'happy' | 'thinking'; text: string } | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [startedAt] = useState(() => Date.now());

  const question = questions[currentIndex];
  const progressText = `${Math.min(currentIndex + 1, questions.length)} / ${questions.length}`;
  const correctMessage = useMemo(() => correctMessages[currentIndex % correctMessages.length], [currentIndex]);

  if (questions.length === 0) {
    return (
      <View style={base.page}>
        <View style={[base.panel, s.center]}>
          <View style={s.badge}>
            <Text style={s.badgeText}>☆</Text>
          </View>
          <Text style={s.h2}>这里暂时没有题目</Text>
          <Text style={s.p}>先回首页看看别的练习吧。</Text>
          <Pressable accessibilityRole="button" style={base.primaryButton} onPress={onExit}>
            <Text style={base.primaryButtonText}>{exitLabel}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (result) {
    return (
      <View style={base.page}>
        <View style={[base.panel, s.center]}>
          <View style={s.badge}>
            <Text style={s.badgeText}>★</Text>
          </View>
          <Text style={base.eyebrow}>完成啦</Text>
          <Text style={[base.h1, { textAlign: 'center' }]} accessibilityRole="header">
            {getResultMessage(result.correctCount, questions.length)}
          </Text>
          <View style={s.resultGrid}>
            <View style={s.resultCell}>
              <Text style={s.resultLabel}>答对</Text>
              <Text style={s.resultValue}>
                {result.correctCount} / {questions.length}
              </Text>
            </View>
            <View style={s.resultCell}>
              <Text style={s.resultLabel}>用时</Text>
              <Text style={s.resultValue}>{formatDuration(result.durationSeconds)}</Text>
            </View>
          </View>
          <View style={{ gap: 14, alignSelf: 'stretch' }}>
            <Pressable accessibilityRole="button" style={[base.primaryButton, s.secondary]} onPress={onExit}>
              <Text style={[base.primaryButtonText, { color: color.smallButton }]}>{exitLabel}</Text>
            </Pressable>
            {onFinished ? (
              <Pressable accessibilityRole="button" style={base.primaryButton} onPress={onFinished}>
                <Text style={base.primaryButtonText}>看看错题</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  function handleOptionClick(option: string) {
    if (!question || isAnswered) return;
    setSelectedOption(option);
    setIsAnswered(true);
    if (option === question.answer) {
      setCorrectCount((v) => v + 1);
      if (mode === 'mistake') markWrongQuestionMastered(question.id);
      setFeedback({ kind: 'happy', text: correctMessage });
      return;
    }
    saveWrongQuestion(question.id);
    setFeedback({ kind: 'thinking', text: `我们再想一想。正确答案是 ${question.answer}。${question.explanation}` });
  }

  function finishPractice() {
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    savePracticeRecord({ mode, category, total: questions.length, correctCount, durationSeconds });
    setResult({ correctCount, durationSeconds });
  }

  function goNext() {
    if (currentIndex === questions.length - 1) {
      finishPractice();
      return;
    }
    setCurrentIndex((v) => v + 1);
    setSelectedOption(null);
    setFeedback(null);
    setIsAnswered(false);
  }

  return (
    <View style={base.page}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" style={base.smallButton} onPress={onExit}>
          <Text style={base.smallButtonText}>{exitLabel}</Text>
        </Pressable>
        <View>
          <Text style={base.eyebrow}>{title}</Text>
          <Text style={[base.h1, { marginBottom: 0 }]} accessibilityRole="header">
            {question.type}
          </Text>
        </View>
        <View style={s.pill}>
          <Text style={s.pillText}>{progressText}</Text>
        </View>
      </View>

      <View style={[base.panel, { padding: 20 }]}>
        {question.visual ? <QuestionVisual visual={question.visual} /> : null}
        <View style={{ marginBottom: 24 }}>
          <PinyinText text={question.question} size={38} weight="900" textColor={color.question} lineHeight={52.44} />
        </View>
        <View style={{ gap: 16 }}>
          {question.options.map((option) => {
            const isSelected = selectedOption === option;
            const isCorrect = option === question.answer;
            const thinking = isSelected && !isCorrect;
            const correct = isAnswered && isCorrect;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={option}
                key={option}
                disabled={isAnswered}
                onPress={() => handleOptionClick(option)}
                style={[
                  s.option,
                  isAnswered && !thinking && !correct && { opacity: 0.72 },
                  thinking && { borderColor: '#f5c46d', backgroundColor: '#fff5d8' },
                  correct && { borderColor: '#7ec998', backgroundColor: '#e2f8e8' },
                ]}
              >
                <PinyinText text={option} size={24} weight="900" textColor={color.option} lineHeight={34.08} />
              </Pressable>
            );
          })}
        </View>

        {feedback ? (
          <View style={[s.feedback, feedback.kind === 'happy' ? s.happy : s.thinking]}>
            <View style={s.feedbackIcon}>
              <Text style={{ fontWeight: '900', color: feedback.kind === 'happy' ? '#275d3b' : '#74531e' }}>
                {feedback.kind === 'happy' ? '✓' : '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <PinyinText
                text={feedback.text}
                size={20}
                lineHeight={30}
                textColor={feedback.kind === 'happy' ? '#275d3b' : '#74531e'}
              />
            </View>
          </View>
        ) : null}

        {isAnswered ? (
          <Pressable accessibilityRole="button" style={[base.primaryButton, { marginTop: 22 }]} onPress={goNext}>
            <Text style={base.primaryButtonText}>{currentIndex === questions.length - 1 ? '完成练习' : '下一题'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { gap: 20, marginBottom: 24, alignItems: 'flex-start' },
  pill: {
    minHeight: 38,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },
  pillText: { color: '#3f5a74', fontSize: 18, fontWeight: '800' },
  option: {
    minHeight: 86,
    padding: 18,
    borderWidth: 2,
    borderColor: color.optionBorder,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  feedback: { flexDirection: 'row', gap: 12, marginTop: 22, padding: 16, paddingHorizontal: 18, borderRadius: 8 },
  happy: { backgroundColor: '#e1f8e8' },
  thinking: { backgroundColor: '#fff3cd' },
  feedbackIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  center: { padding: 34, alignItems: 'center' },
  badge: {
    width: 74,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    borderRadius: 8,
    backgroundColor: '#fff4c7',
  },
  badgeText: { color: '#7a5a0d', fontSize: 40 },
  h2: { marginBottom: 19.92, color: color.ink, fontSize: 24, fontWeight: '700' },
  p: { marginBottom: 16, color: color.ink, fontSize: 16 },
  resultGrid: { alignSelf: 'stretch', gap: 14, marginVertical: 26 },
  resultCell: { padding: 18, borderRadius: 8, backgroundColor: '#f3f8ff' },
  resultLabel: { marginBottom: 8, color: color.soft, fontSize: 18, fontWeight: '700' },
  resultValue: { color: '#244565', fontSize: 30, fontWeight: '700' },
  secondary: { backgroundColor: '#ffffff' },
});
