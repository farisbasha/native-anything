import { marked, type Tokens } from 'marked';
import React from 'react';
import { Linking, Text, View } from 'react-native';

import { LINK, P, Txt } from './html';

// ArticleBody in the original: `dangerouslySetInnerHTML={{ __html: marked.parse(body) }}`. React Native has no
// HTML, so the same `marked` lexer produces tokens and this file draws the ones Conduit articles use.
type Tok = Tokens.Generic;

function inline(tokens: Tok[] | undefined, key = 'i'): React.ReactNode[] {
  return (tokens ?? []).map((t, i) => {
    const k = `${key}${i}`;
    switch (t.type) {
      case 'strong':
        return (
          <Text key={k} style={{ fontWeight: 'bold' }}>
            {inline(t.tokens, k)}
          </Text>
        );
      case 'em':
        return (
          <Text key={k} style={{ fontStyle: 'italic' }}>
            {inline(t.tokens, k)}
          </Text>
        );
      case 'codespan':
        return (
          <Text key={k} style={{ fontFamily: 'monospace' }}>
            {t.text}
          </Text>
        );
      case 'del':
        return (
          <Text key={k} style={{ textDecorationLine: 'line-through' }}>
            {inline(t.tokens, k)}
          </Text>
        );
      case 'link':
        return (
          <Text
            key={k}
            style={{ color: LINK, textDecorationLine: 'underline' }}
            onPress={() => Linking.openURL(t.href)}
          >
            {inline(t.tokens, k)}
          </Text>
        );
      case 'br':
        return '\n';
      case 'image':
        return t.text;
      default:
        return t.tokens ? inline(t.tokens, k) : (t.text ?? t.raw);
    }
  });
}

function blocks(tokens: Tok[], key = 'b'): React.ReactNode[] {
  return tokens.map((t, i) => {
    const k = `${key}${i}`;
    switch (t.type) {
      case 'paragraph':
        return (
          <P key={k} style={{ marginTop: 16 }}>
            {inline(t.tokens, k)}
          </P>
        );
      case 'heading': {
        const size = [32, 24, 18.72, 16, 13.28, 10.72][Math.min(t.depth, 6) - 1];
        return (
          <Txt
            key={k}
            accessibilityRole="header"
            style={{
              fontSize: size,
              lineHeight: size * 1.15,
              fontWeight: 'bold',
              marginVertical: size * 0.67,
            }}
          >
            {inline(t.tokens, k)}
          </Txt>
        );
      }
      case 'list':
        return (
          <View key={k} style={{ marginVertical: 16, paddingLeft: 40 }}>
            {(t.items as Tok[]).map((item, n) => (
              <View key={`${k}-${n}`} style={{ flexDirection: 'row' }}>
                <Txt style={{ position: 'absolute', left: -22 }} importantForAccessibility="no">
                  {t.ordered ? `${Number(t.start || 1) + n}.` : '•'}
                </Txt>
                <View style={{ flex: 1 }}>{blocks(item.tokens as Tok[], `${k}-${n}`)}</View>
              </View>
            ))}
          </View>
        );
      case 'code':
        return (
          <Text key={k} style={{ fontFamily: 'monospace', fontSize: 13, marginVertical: 13 }}>
            {t.text}
          </Text>
        );
      case 'blockquote':
        return (
          <View key={k} style={{ marginVertical: 16, marginHorizontal: 40 }}>
            {blocks(t.tokens as Tok[], k)}
          </View>
        );
      case 'hr':
        return <View key={k} style={{ height: 1, backgroundColor: '#9a9a9a', marginVertical: 8 }} />;
      case 'space':
        return null;
      case 'text':
        return <Txt key={k}>{inline(t.tokens, k)}</Txt>;
      default:
        return <P key={k}>{t.raw}</P>;
    }
  });
}

export function Markdown({ source }: { source: string }) {
  const tokens = React.useMemo(() => marked.lexer(source) as Tok[], [source]);
  return <View>{blocks(tokens)}</View>;
}
