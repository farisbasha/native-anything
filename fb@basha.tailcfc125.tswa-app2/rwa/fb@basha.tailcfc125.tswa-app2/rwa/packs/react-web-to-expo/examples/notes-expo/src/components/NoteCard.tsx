import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bs, type } from '../theme';
import type { SimplifiedNote } from '../types';

/** web: react-bootstrap `Card as={Link}` with the title (fs-5) and a badge per tag, centred. */
export function NoteCard({ id, title, tags }: SimplifiedNote) {
  return (
    <Link href={{ pathname: '/[id]', params: { id } }} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[title, ...tags.map((t) => t.label)].join(' ')}
        style={s.card}
      >
        <View style={s.body}>
          <Text style={type.fs5}>{title}</Text>
          {tags.length > 0 ? (
            <View style={s.badges}>
              {tags.map((tag) => (
                <View key={tag.id} style={s.badge}>
                  <Text style={s.badgeText}>{tag.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}

export function Badge({ label }: { label: string }) {
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: 'rgba(33, 37, 41, 0.175)', borderRadius: 6, backgroundColor: bs.white },
  body: { padding: 16, alignItems: 'center', justifyContent: 'center', gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  badge: { backgroundColor: bs.primary, borderRadius: 6, paddingVertical: 4.2, paddingHorizontal: 6.6 },
  badgeText: { color: bs.white, fontSize: 12, lineHeight: 12, fontWeight: 'bold' },
});
