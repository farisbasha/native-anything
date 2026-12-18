// Port of src/features/users/UserForm.tsx: the add / edit dialog.
// Validation happens where the original's does (form.09): the browser's own constraint check on submit (required, minlength,
// type="email") and then validateUser() in the provider, whose message ("Enter a valid email address.") is drawn as a Failure
// at the top of the form. The browser's bubble is not in the page: here it is an Alert (not compared).
import { Alert, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { Dialog, Failure, ModalActions } from '../../components/shared';
import { FormField, TextField, useAsyncForm } from '../../components/forms/FormFields';
import { SelectField } from '../../components/forms/SelectField';
import { Button } from '../../components/ui';
import { validateUser } from '../../core/model';
import type { Role, User, UserInput, UserStatus } from '../../core/model';
import { W } from '../../theme';

const blank: UserInput = { name: '', email: '', role: 'viewer', status: 'active' };
/** The HTML standard's "valid email address" (what `type="email"` checks before the form is submitted). */
const htmlEmail =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

/** Constraint validation of the two inputs (required, minLength 2, type email), in document order. */
function browserCheck(values: UserInput): string | null {
  if (values.name === '') return 'Please fill out this field.';
  if (values.name.length < 2) return `Please lengthen this text to 2 characters or more (you are currently using ${values.name.length} character).`;
  if (values.email === '') return 'Please fill out this field.';
  if (!htmlEmail.test(values.email)) return 'Please enter an email address.';
  return null;
}

export function UserForm({ user, onClose, onSaved }: { user: User | null; onClose: () => void; onSaved: () => void }) {
  const { t, data } = useWorkspace();
  const form = useAsyncForm<UserInput>(
    user ? { name: user.name, email: user.email, role: user.role, status: user.status } : blank,
    (values) => (user ? data.updateUser(user.id, validateUser(values)) : data.createUser(validateUser(values))),
    onSaved,
  );
  const submit = () => {
    const issue = browserCheck(form.values);
    if (issue) Alert.alert(issue);
    else void form.submit();
  };
  return (
    <Dialog title={t(user ? 'editUser' : 'addUser')} busy={form.busy} onClose={onClose}>
      {/* `.form-stack`: grid, gap 15 */}
      <View style={{ gap: 15 }}>
        {form.error !== null && <Failure error={form.error} />}
        <TextField
          label={t('name')}
          autoFocus
          maxLength={100}
          editable={!form.busy}
          value={form.values.name}
          onChangeText={(text) => form.setField('name', text)}
        />
        <TextField
          label={t('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={254}
          editable={!form.busy}
          value={form.values.email}
          onChangeText={(text) => form.setField('email', text)}
        />
        {/* `.form-row`: one column at the phone width, gap 12 */}
        <View style={{ gap: 12 }}>
          <FormField label={t('role')}>
            <SelectField<Role>
              label={t('role')}
              value={form.values.role}
              options={[
                { value: 'viewer', label: t('viewer') },
                { value: 'admin', label: t('admin') },
              ]}
              onChange={(value) => form.setField('role', value)}
              above
              weight={W[600]}
              disabled={form.busy}
            />
          </FormField>
          <FormField label={t('status')}>
            <SelectField<UserStatus>
              label={t('status')}
              value={form.values.status}
              options={[
                { value: 'active', label: t('active') },
                { value: 'inactive', label: t('inactive') },
              ]}
              onChange={(value) => form.setField('status', value)}
              above
              weight={W[600]}
              disabled={form.busy}
            />
          </FormField>
        </View>
        <ModalActions>
          <Button label={t('cancel')} disabled={form.busy} onPress={onClose} />
          <Button variant="primary" label={t(form.busy ? 'loading' : 'save')} disabled={form.busy} onPress={submit} />
        </ModalActions>
      </View>
    </Dialog>
  );
}
