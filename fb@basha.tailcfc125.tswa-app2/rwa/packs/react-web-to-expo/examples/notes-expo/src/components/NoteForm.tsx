import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { View } from 'react-native';

import { is } from '../rwa-defects';
import type { NoteData, Tag } from '../types';
import { Button, Col, FormControl, Label, LinkButton, Row } from './ui';
import { TagSelect } from './TagSelect';

interface Props extends Partial<NoteData> {
  onSubmit: (data: NoteData) => void;
  onAddTag: (tag: Tag) => void;
  availableTags: Tag[];
  /** Where Cancel goes (web: `Link to=".."`). */
  cancelHref: string;
}

/** web: NoteForm, used for both creating and editing notes. */
export function NoteForm({ onSubmit, onAddTag, availableTags, title = '', markdown = '', tags = [], cancelHref }: Props) {
  const [name, setName] = useState(title);
  const [text, setText] = useState(markdown);
  const [selectedTags, setSelectedTags] = useState<Tag[]>(tags);

  const submit = () => {
    // The web form has `required` on both fields: the browser blocks an empty submit.
    if (name.trim() === '' || text.trim() === '') return;
    onSubmit({ title: name, markdown: text, tags: selectedTags });
  };

  return (
    <View style={{ gap: 24 }}>
      <Row>
        <Col>
          <Label>Name</Label>
          <FormControl accessibilityLabel="Name" value={name} onChangeText={setName} />
        </Col>
        <Col>
          <Label>Tags</Label>
          <TagSelect
            placeholder="Create"
            inputLabel="Tags"
            value={selectedTags}
            options={availableTags}
            onChange={setSelectedTags}
            onCreate={(label) => {
              const tag = { id: randomUUID(), label };
              onAddTag(tag);
              setSelectedTags((prev) => [...prev, tag]);
            }}
          />
        </Col>
      </Row>
      <View>
        <Label>Text</Label>
        <FormControl
          accessibilityLabel="Text"
          multiline
          value={text}
          onChangeText={setText}
          style={{ height: 374 }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Button label="Save" variant="primary" onPress={submit} />
        <LinkButton href={cancelHref as never} label="Cancel" variant="outline-secondary" />
      </View>
    </View>
  );
}
