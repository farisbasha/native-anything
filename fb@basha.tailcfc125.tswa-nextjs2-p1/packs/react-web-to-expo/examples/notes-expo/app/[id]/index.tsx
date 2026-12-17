import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Badge } from '../../src/components/NoteCard';
import { Markdown } from '../../src/components/Markdown';
import { Button, Col, LinkButton, Row, Screen } from '../../src/components/ui';
import { useNotes } from '../../src/notes';
import { type } from '../../src/theme';
import { useNote } from './_layout';

/** web: pages/Note.tsx at `/:id`. */
export default function NoteDetail() {
  const note = useNote();
  const { onDeleteNote } = useNotes();
  return (
    <Screen>
      <Row style={{ alignItems: 'center', marginBottom: 24 }}>
        <Col>
          <Text accessibilityRole="header" style={[type.h1, { marginBottom: 8 }]}>
            {note.title}
          </Text>
          {note.tags.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {note.tags.map((tag) => (
                <Badge key={tag.id} label={tag.label} />
              ))}
            </View>
          ) : null}
        </Col>
        <Col auto>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <LinkButton href={{ pathname: '/[id]/edit', params: { id: note.id } }} label="Edit" variant="primary" />
            <Button
              label="Delete"
              variant="outline-danger"
              onPress={() => {
                onDeleteNote(note.id);
                router.replace('/');
              }}
            />
            <LinkButton href="/" label="Back" variant="outline-secondary" />
          </View>
        </Col>
      </Row>
      <Markdown>{note.markdown}</Markdown>
    </Screen>
  );
}
