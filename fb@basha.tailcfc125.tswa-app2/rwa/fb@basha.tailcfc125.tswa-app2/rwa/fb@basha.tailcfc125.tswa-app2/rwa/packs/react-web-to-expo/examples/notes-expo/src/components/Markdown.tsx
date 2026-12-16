import { Linking, Text, View } from 'react-native';

import { bs, type } from '../theme';

/**
 * A small stand-in for `react-markdown`: paragraphs, headings (#), bullet lists (- or *), **bold**, *italic*,
 * `code` and [links](url). Everything else is drawn as plain text. This is a documented gap (see MAPPING.md).
 */
function inline(src: string, key: string) {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let i = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith('**')) out.push(<Text key={k} style={{ fontWeight: 'bold' }}>{t.slice(2, -2)}</Text>);
    else if (t.startsWith('`')) out.push(<Text key={k} style={{ fontFamily: 'monospace', color: '#d63384' }}>{t.slice(1, -1)}</Text>);
    else if (t.startsWith('[')) {
      const [, label, url] = /\[([^\]]+)\]\(([^)]+)\)/.exec(t) ?? [];
      out.push(<Text key={k} style={{ color: bs.primary, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(url)}>{label}</Text>);
    } else out.push(<Text key={k} style={{ fontStyle: 'italic' }}>{t.slice(1, -1)}</Text>);
    last = m.index + t.length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}

export function Markdown({ children }: { children: string }) {
  const blocks = children.replace(/\r\n/g, '\n').split(/\n{2,}/).filter((b) => b.trim());
  return (
    <View>
      {blocks.map((block, i) => {
        const key = `b${i}`;
        const h = /^(#{1,6})\s+(.*)$/.exec(block);
        if (h) {
          const size = [32, 24, 19, 16, 14, 13][h[1].length - 1];
          return (
            <Text key={key} accessibilityRole="header" style={[type.body, { fontSize: size, lineHeight: size * 1.2, fontWeight: '500', marginBottom: 8 }]}>
              {inline(h[2], key)}
            </Text>
          );
        }
        const lines = block.split('\n');
        if (lines.every((l) => /^[-*]\s+/.test(l))) {
          return (
            <View key={key} style={{ marginBottom: 16, paddingLeft: 32 }}>
              {lines.map((l, j) => (
                <Text key={`${key}-${j}`} style={type.body}>
                  {'• '}
                  {inline(l.replace(/^[-*]\s+/, ''), `${key}-${j}`)}
                </Text>
              ))}
            </View>
          );
        }
        return (
          <Text key={key} style={[type.body, { marginBottom: 16 }]}>
            {inline(lines.join('\n'), key)}
          </Text>
        );
      })}
    </View>
  );
}
