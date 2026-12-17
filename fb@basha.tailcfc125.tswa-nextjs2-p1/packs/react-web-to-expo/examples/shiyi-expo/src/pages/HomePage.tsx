import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PracticeRecord } from '../types/question';
import { formatDuration } from '../utils/practice';
import { getActiveWrongQuestionIds, getPracticeRecords } from '../utils/storage';
import { is } from '../rwa-defects';
import { base, color, shadow } from '../theme';

interface Props {
  onDaily: () => void;
  onSpecial: () => void;
  onMistakes: () => void;
}

export function HomePage({ onDaily, onSpecial, onMistakes }: Props) {
  const [records, setRecords] = useState<PracticeRecord[]>([]);
  const [wrongCount, setWrongCount] = useState(0);

  useEffect(() => {
    setRecords(getPracticeRecords().slice(0, 3));
    setWrongCount(getActiveWrongQuestionIds().length);
  }, []);

  return (
    <View style={base.page}>
      <View style={[s.welcome, is('shifted-block') && { paddingTop: 74 }]}>
        {is('missing-text') ? null : (
          <Text style={[base.eyebrow, is('wrong-text-color') && { color: '#d9480f' }]}>一年级下册</Text>
        )}
        <Text style={[base.h1, is('larger-type') && { fontSize: 46, lineHeight: 52 }]} accessibilityRole="header">
          李安岚的数学练习乐园
        </Text>
        <Text style={s.note}>{is('changed-text') ? '每天一点点，数字会越来越熟练。' : '每天一点点，数字会越来越熟。'}</Text>
        {is('extra-text') ? <Text style={s.note}>测试版</Text> : null}
      </View>

      <View style={s.actions}>
        {is('swapped-order') ? (
          <Card bg="#e3f8e8" icon="◇" title="专项练习" sub="选一个题型" onPress={onSpecial} />
        ) : null}
        <Card
          bg={is('wrong-background') ? '#ffe0e0' : '#dff1ff'}
          icon={'☀\uFE0E'}
          title="每日练习"
          sub="10 道小题"
          onPress={onDaily}
          short={is('smaller-control')}
        />
        {is('missing-control') || is('swapped-order') ? null : (
          <Card bg="#e3f8e8" icon="◇" title="专项练习" sub="选一个题型" onPress={onSpecial} />
        )}
        <Card
          bg="#ffe7f0"
          icon="↻"
          title="错题再练"
          sub={wrongCount > 0 ? `${wrongCount} 道待练` : '都掌握啦'}
          onPress={onMistakes}
        />
      </View>

      <View style={[base.panel, s.panel]}>
        <View>
          <Text style={base.eyebrow}>练习小记录</Text>
          <Text style={s.h2} accessibilityRole="header">
            最近完成
          </Text>
        </View>
        {records.length > 0 ? (
          <View style={{ gap: 10 }}>
            {records.map((r) => (
              <View key={r.id} style={s.record}>
                <Text style={s.recordText}>{r.category ?? (r.mode === 'daily' ? '每日练习' : '错题再练')}</Text>
                <Text style={s.recordStrong}>
                  {r.correctCount}/{r.total}
                </Text>
                <Text style={s.recordText}>{formatDuration(r.durationSeconds)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={s.soft}>完成一次练习后，这里会出现小记录。</Text>
        )}
      </View>
    </View>
  );
}

function Card(p: { bg: string; icon: string; title: string; sub: string; onPress: () => void; short?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.title} ${p.sub}`}
      onPress={p.onPress}
      style={[s.card, { backgroundColor: p.bg }, p.short && { minHeight: 0, padding: 8, height: 100 }]}
    >
      <View style={s.cardIcon} importantForAccessibility="no-hide-descendants">
        <Text style={s.cardIconText}>{p.icon}</Text>
      </View>
      <Text style={s.cardTitle}>{p.title}</Text>
      <Text style={s.cardSub}>{p.sub}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  welcome: { paddingTop: 34, paddingBottom: 24 },
  note: { maxWidth: 520, color: color.note, fontSize: 24, lineHeight: 34.8 },
  actions: { gap: 18, marginTop: 26, marginBottom: 30 },
  card: {
    minHeight: 150,
    padding: 24,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 8,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    ...shadow,
  },
  cardIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
  cardIconText: { color: '#23344d', fontSize: 28 },
  cardTitle: { color: '#23344d', fontSize: 30, lineHeight: 36, fontWeight: '700' },
  cardSub: { color: '#536376', fontSize: 19, fontWeight: '700' },
  panel: { gap: 24, padding: 24 },
  h2: { color: color.ink, fontSize: 30, fontWeight: '700' },
  soft: { color: color.soft, fontSize: 19 },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f3f8ff',
  },
  recordText: { color: '#4c5f72', fontSize: 18 },
  recordStrong: { color: '#244565', fontSize: 18, fontWeight: '700' },
});
