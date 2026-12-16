import { router } from 'expo-router';
import { Text } from 'react-native';

import { NoteForm } from '../../src/components/NoteForm';
import { Screen } from '../../src/components/ui';
import { useNotes } from '../../src/notes';
import { type } from '../../src/theme';
import { useNote } from './_layout';

/** web: pages/EditNote.tsx at `/:id/edit`. */
export default function EditNote() {
  const note = useNote();
  const { onUpdateNote, addTag, tags } = useNotes();
  return (
    <Screen>
      <Text accessibilityRole="header" style={[type.h1, { marginBottom: 24 }]}>
        Edit Note
      </Text>
      <NoteForm
        title={note.title}
        markdown={note.markdown}
        tags={note.tags}
        availableTags={tags}
        onAddTag={addTag}
        cancelHref={`/${note.id}`}
        onSubmit={(data) => {
          onUpdateNote(note.id, data);
          router.replace({ pathname: '/[id]', params: { id: note.id } });
        }}
      />
    </Screen>
  );
}
