import { router } from 'expo-router';
import { Text } from 'react-native';

import { NoteForm } from '../src/components/NoteForm';
import { Screen } from '../src/components/ui';
import { useNotes } from '../src/notes';
import { type } from '../src/theme';

/** web: pages/NewNote.tsx at `/new`. */
export default function NewNote() {
  const { onCreateNote, addTag, tags } = useNotes();
  return (
    <Screen>
      <Text accessibilityRole="header" style={[type.h1, { marginBottom: 24 }]}>
        Create Note
      </Text>
      <NoteForm
        availableTags={tags}
        onAddTag={addTag}
        cancelHref="/"
        onSubmit={(data) => {
          onCreateNote(data);
          router.replace('/');
        }}
      />
    </Screen>
  );
}
