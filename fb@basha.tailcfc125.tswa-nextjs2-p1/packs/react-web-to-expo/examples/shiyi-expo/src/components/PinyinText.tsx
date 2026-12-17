import { pinyin } from 'pinyin-pro';
import { StyleSheet, Text, View } from 'react-native';

import { color } from '../theme';

interface Token {
  origin: string;
  pinyin: string;
  isZh: boolean;
}

interface Props {
  text: string;
  /** Font size of the surrounding text; pinyin is 0.38 of it, like the web `em` rules. */
  size: number;
  weight?: '400' | '700' | '800' | '900';
  textColor: string;
  lineHeight?: number;
}

/**
 * Ruby text: pinyin above each hanzi. The web version uses inline-flex columns inside a paragraph;
 * here each token is a small column inside a wrapping row.
 */
export function PinyinText({ text, size, weight = '700', textColor, lineHeight }: Props) {
  const tokens = pinyin(text, { toneType: 'symbol', toneSandhi: true, type: 'all' }) as Token[];
  const hasPinyin = tokens.some((t) => t.isZh && t.pinyin);
  const main = { color: textColor, fontSize: size, fontWeight: weight, lineHeight: lineHeight ?? size * 1.05 };
  const rt = { color: color.pinyin, fontSize: size * 0.38, lineHeight: size * 0.38, fontWeight: '800' as const };

  if (!hasPinyin) {
    return <Text style={[main, { lineHeight: lineHeight ?? size * 1.38 }]}>{tokens.map((t) => t.origin).join('')}</Text>;
  }
  return (
    <View style={s.row}>
      {tokens.map((t, i) => {
        if (t.isZh && t.pinyin) {
          return (
            <View key={`${t.origin}-${i}`} style={s.col}>
              <Text style={[rt, { textAlign: 'center' }]} importantForAccessibility="no">
                {t.pinyin}
              </Text>
              <Text style={main}>{t.origin}</Text>
            </View>
          );
        }
        if (t.origin.trim()) {
          return (
            <View key={`${t.origin}-${i}`} style={s.col}>
              <Text style={[rt, { opacity: 0 }]}>{' '}</Text>
              <Text style={main}>{t.origin}</Text>
            </View>
          );
        }
        return (
          <Text key={`${t.origin}-${i}`} style={main}>
            {t.origin}
          </Text>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 2, rowGap: 6 },
  col: { alignItems: 'center' },
});
