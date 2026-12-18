// Port of src/features/users/DeleteDialog.tsx.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { Dialog, Failure, ModalActions } from '../../components/shared';
import { Avatar, Button } from '../../components/ui';
import type { User } from '../../core/model';
import { W, font } from '../../theme';

export function DeleteDialog({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: () => void }) {
  const { t, data } = useWorkspace();
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      await data.deleteUser(user.id);
      onSaved();
    } catch (issue) {
      setError(issue);
    } finally {
      setBusy(false);
    }
  }
  // The <small> has no size of its own: the user-agent's `font-size: smaller` is the parent's size / 1.2 (14 / 1.2).
  const small = 14 / 1.2;
  return (
    <Dialog title={t('deleteUser')} onClose={onClose} busy={busy}>
      {/* `.dialog-text`: muted, margin-bottom 15 */}
      <Text style={{ ...font(14), color: c.muted, marginBottom: 15 }}>{t('deleteConfirm')}</Text>
      {/* `.delete-account`: row, centred, gap 12, surface-alt, padding 12, 1px border, radius 9, margin-bottom 15 */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: c.surfaceAlt,
          padding: 12,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 9,
          marginBottom: 15,
        }}
      >
        <Avatar name={user.name} />
        <View style={{ flexShrink: 1 }}>
          <Text style={{ ...font(14), fontWeight: W[700], color: c.text }}>{user.name}</Text>
          <Text style={{ ...font(small), color: c.muted }}>{user.email}</Text>
        </View>
      </View>
      {error !== null && <Failure error={error} />}
      {/* margin-block-start 10 collapses into the 15 above (block flow) */}
      <ModalActions collapsed>
        <Button label={t('cancel')} disabled={busy} onPress={onClose} />
        <Button variant="danger" label={t(busy ? 'loading' : 'delete')} disabled={busy} onPress={() => void remove()} />
      </ModalActions>
    </Dialog>
  );
}
