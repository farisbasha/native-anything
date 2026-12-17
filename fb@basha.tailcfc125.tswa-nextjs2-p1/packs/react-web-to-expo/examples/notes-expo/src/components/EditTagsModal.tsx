import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bs, type } from '../theme';
import type { Tag } from '../types';
import { Button, Col, FormControl, Row } from './ui';

interface Props {
  show: boolean;
  availableTags: Tag[];
  handleClose: () => void;
  onDeleteTag: (id: string) => void;
  onUpdateTag: (id: string, label: string) => void;
}

/**
 * web: react-bootstrap `Modal` (title "Edit Note" is the original's own text), one row per tag.
 * Drawn as an overlay inside the screen, not with React Native's `Modal`: a Modal is a separate Android window, and
 * `uiautomator` then dumps only the dialog, so the page behind it (still in the web's accessibility tree) would be missing.
 */
export function EditTagsModal({ show, availableTags, handleClose, onDeleteTag, onUpdateTag }: Props) {
  const insets = useSafeAreaInsets();
  if (!show) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[s.backdrop, { paddingTop: 8 + insets.top }]} onTouchEnd={handleClose}>
        <View style={s.dialog} onTouchEnd={(e) => e.stopPropagation()}>
          <View style={s.header}>
            <Text style={[type.h4, { fontSize: 21.552 }]}>Edit Note</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={handleClose} style={s.close}>
              <View style={[s.bar, { transform: [{ rotate: '45deg' }] }]} />
              <View style={[s.bar, { transform: [{ rotate: '-45deg' }] }]} />
            </Pressable>
          </View>
          <View style={s.body}>
            <View style={{ gap: 8 }}>
              {availableTags.map((tag) => (
                <Row key={tag.id}>
                  <Col>
                    <FormControl accessibilityLabel="Tag" value={tag.label} onChangeText={(v) => onUpdateTag(tag.id, v)} />
                  </Col>
                  <Col auto>
                    <Button
                      label={'×'}
                      accessibilityLabel={'×'}
                      variant="outline-danger"
                      onPress={() => onDeleteTag(tag.id)}
                    />
                  </Col>
                </Row>
              ))}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', paddingHorizontal: 8, paddingBottom: 8 },
  dialog: { backgroundColor: bs.white, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.175)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: bs.border,
  },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', width: 16, height: 2, borderRadius: 1, backgroundColor: '#000000' },
  body: { padding: 16 },
});
