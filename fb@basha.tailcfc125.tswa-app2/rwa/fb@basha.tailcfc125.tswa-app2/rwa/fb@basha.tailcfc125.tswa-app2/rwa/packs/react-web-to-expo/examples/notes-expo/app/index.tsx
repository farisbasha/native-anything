import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { EditTagsModal } from '../src/components/EditTagsModal';
import { NoteCard } from '../src/components/NoteCard';
import { TagSelect } from '../src/components/TagSelect';
import { Button, Col, FormControl, Label, LinkButton, Row, Screen } from '../src/components/ui';
import { useNotes } from '../src/notes';
import { is } from '../src/rwa-defects';
import { type } from '../src/theme';
import type { Tag } from '../src/types';

/** web: pages/NoteList.tsx at `/`. */
export default function NoteList() {
  const { notes, tags, updateTag, deleteTag } = useNotes();
  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [title, setTitle] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(
    () =>
      notes.filter(
        (n) =>
          (title === '' || n.title.toLowerCase().includes(title.toLowerCase())) &&
          (selectedTags.length === 0 || selectedTags.every((t) => n.tags.some((nt) => nt.id === t.id))),
      ),
    [title, selectedTags, notes],
  );

  return (
    <Screen
      overlay={
        <EditTagsModal
          show={modalOpen}
          handleClose={() => setModalOpen(false)}
          availableTags={tags}
          onDeleteTag={deleteTag}
          onUpdateTag={updateTag}
        />
      }
    >
      <Row style={{ alignItems: 'center', marginBottom: 24 }}>
        <Col>
          <Text
            accessibilityRole="header"
            style={[type.h1, { marginBottom: 8 }, is('larger-type') && { fontSize: 40, lineHeight: 48 }, is('wrong-text-color') && { color: '#d9480f' }]}
          >
            Your Notes List
          </Text>
        </Col>
        <Col auto>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {is('swapped-order') ? (
              <Button label="Edit Tags" variant="outline-secondary" onPress={() => setModalOpen(true)} />
            ) : null}
            <LinkButton
              href="/new"
              label="Create Note"
              variant="primary"
              style={is('wrong-background') ? { backgroundColor: '#198754', borderColor: '#198754' } : undefined}
            />
            {is('missing-control') || is('swapped-order') ? null : (
              <Button
                label="Edit Tags"
                variant="outline-secondary"
                style={is('smaller-control') ? { paddingVertical: 0, height: 28 } : undefined}
                onPress={() => setModalOpen(true)}
              />
            )}
          </View>
        </Col>
      </Row>
      <View style={is('shifted-block') ? { paddingTop: 40 } : undefined}>
        {is('missing-text') ? null : (
          <Text accessibilityRole="header" style={[type.h4, { marginBottom: 8 }]}>
            {is('changed-text') ? 'You can filter list by name and tags' : 'You can filter list via name and tags'}
          </Text>
        )}
        {is('extra-text') ? <Text style={type.body}>Beta</Text> : null}
        <Row style={{ marginBottom: 24 }}>
          <Col>
            <Label>Name</Label>
            <FormControl accessibilityLabel="Name" value={title} onChangeText={setTitle} />
          </Col>
          <Col>
            <Label>Tags</Label>
            <TagSelect placeholder="Select" value={selectedTags} options={tags} onChange={setSelectedTags} />
          </Col>
        </Row>
      </View>
      <View style={{ gap: 16 }}>
        {filtered.map((note) => (
          <NoteCard key={note.id} id={note.id} title={note.title} tags={note.tags} />
        ))}
      </View>
    </Screen>
  );
}
