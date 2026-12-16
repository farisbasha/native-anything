import { Pressable, Text, View } from 'react-native';

import { LESSONS } from '../../src/data';
import { base, bold, C, card, H1, muted, Page, T } from '../../src/ui';

// Port of src/pages/LessonsPage.tsx (the list; the lesson pages themselves are not ported). h2 = 24 px with the level pill inside.
const LEVELS = ['Beginner', 'Junior', 'Fresher'] as const;
const PILL = { Beginner: C.success, Junior: '#e8a317', Fresher: C.danger } as const;

export default function Lessons() {
  return (
    <Page>
      <H1>Lessons</H1>
      <T style={[muted, { marginTop: 16 }]}>
        Each lesson is a small interactive demo. Open its source file next to the page, change something, and watch it hot-reload.
      </T>
      {LEVELS.map((level) => (
        <View key={level}>
          <View style={{ marginTop: 20, height: 36, paddingTop: 10, alignItems: 'flex-start' }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 13,
                lineHeight: 19.5,
                fontWeight: '700',
                color: '#ffffff',
                backgroundColor: PILL[level],
                paddingVertical: 1.25,
                paddingHorizontal: 8,
                borderRadius: 99,
                overflow: 'hidden',
              }}
            >
              {level}
            </Text>
          </View>
          <View style={{ marginTop: 20, rowGap: 10 }}>
            {LESSONS.filter((l) => l[2] === level).map(([slug, title, , summary]) => (
              <Pressable
                key={slug}
                accessibilityRole="link"
                accessibilityLabel={`${title} · ${summary}`}
                style={[card, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 8, rowGap: 8 }]}
              >
                <T style={{ flexShrink: 1, maxWidth: '100%' }}>
                  <T style={bold}>{title}</T>
                  <T style={muted}> · {summary}</T>
                </T>
                <T accessibilityElementsHidden importantForAccessibility="no-hide-descendants">→</T>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Page>
  );
}
