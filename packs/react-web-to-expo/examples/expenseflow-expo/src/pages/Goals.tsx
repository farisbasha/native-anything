// Port of src/pages/Goals.jsx. Styles: index.css 437-453, 505-586, 669-742 with the 600 px and 700 px rules.
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Pencil, Plus, Target, Trash2, Wallet, X } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import {
  ActionButton,
  AddButton,
  CardTop,
  Field,
  ModalLabel,
  PageHeading,
  ProgressTrack,
  SummaryIcon,
  TransactionModal,
  formError,
  modalInput,
  panel,
  summaryCard,
  summaryH2,
  summaryP,
} from '../components/ui';
import { useStore, type Goal } from '../lib/store';
import { toLocaleIN } from '../lib/format';
import { C, font } from '../theme';

const emptyGoal = { name: '', target: '', saved: '' };

export default function Goals() {
  const { goals, setGoals } = useStore();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyGoal);
  const [error, setError] = useState('');

  const totalTarget = goals.reduce((sum, goal) => sum + Number(goal.target), 0);
  const totalSaved = goals.reduce((sum, goal) => sum + Number(goal.saved), 0);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyGoal);
    setError('');
    setShowModal(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingId(goal.id);
    setForm({ name: goal.name, target: String(goal.target), saved: String(goal.saved) });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = () => {
    // form.09: `required`, `min` and `step` stop the submit with the browser's bubble first (not in the page): Alert, not compared
    if (!form.name || form.target.trim() === '' || form.saved.trim() === '') {
      Alert.alert('Please fill out this field.');
      return;
    }
    if (Number(form.target) < 0.01 || Number(form.saved) < 0) {
      Alert.alert(Number(form.target) < 0.01 ? 'Value must be greater than or equal to 0.01.' : 'Value must be greater than or equal to 0.');
      return;
    }
    const target = Number(form.target);
    const saved = Number(form.saved);
    if (!form.name.trim() || !Number.isFinite(target) || !Number.isFinite(saved)) {
      setError('Please enter valid goal details.');
      return;
    }
    if (target <= 0 || saved < 0 || saved > target) {
      setError('Target must be positive, and saved amount must be between zero and the target.');
      return;
    }
    if (editingId !== null) {
      setGoals((previous) => previous.map((goal) => (goal.id === editingId ? { ...goal, name: form.name.trim(), target, saved } : goal)));
    } else {
      setGoals((previous) => [...previous, { id: Date.now(), name: form.name.trim(), target, saved }]);
    }
    setShowModal(false);
    setForm(emptyGoal);
    setEditingId(null);
  };

  const deleteGoal = (id: number) => {
    Alert.alert('Are you sure you want to delete this goal?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => setGoals((previous) => previous.filter((goal) => goal.id !== id)) },
    ]);
  };

  const dialog = showModal ? (
    <TransactionModal
      title={editingId !== null ? 'Edit Goal' : 'Create Savings Goal'}
      closeLabel="Close"
      onClose={() => setShowModal(false)}
      closeContent={<X size={18} color={C.iconBtn} />}
    >
      <ModalLabel>Goal Name</ModalLabel>
      <Field look={modalInput} placeholder="e.g. Buy a laptop" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      <ModalLabel>Target Amount (₹)</ModalLabel>
      <Field look={modalInput} placeholder="e.g. 50000" keyboardType="decimal-pad" value={form.target} onChangeText={(target) => setForm({ ...form, target })} />
      <ModalLabel>Already Saved (₹)</ModalLabel>
      <Field look={modalInput} placeholder="e.g. 10000" keyboardType="decimal-pad" value={form.saved} onChangeText={(saved) => setForm({ ...form, saved })} />
      {error ? <Text style={formError}>{error}</Text> : null}
      <AddButton label={editingId !== null ? 'Save Changes' : 'Create Goal'} center onPress={handleSubmit} style={{ marginTop: 16 }} />
    </TransactionModal>
  ) : null;

  return (
    <Shell overlay={dialog}>
      <PageHeading title="Savings Goals" text="Set targets and track your savings journey.">
        <AddButton label="Add Goal" icon={Plus} iconSize={17} onPress={openAddModal} />
      </PageHeading>

      <View style={{ gap: 19, marginBottom: 25 }}>
        <View style={summaryCard}>
          <CardTop label="Total Goals">
            <SummaryIcon icon={Target} tone="blue" />
          </CardTop>
          <Text style={summaryH2}>{goals.length}</Text>
          <Text style={summaryP}>Your active savings goals</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Target">
            <SummaryIcon icon={Wallet} tone="green" />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalTarget)}</Text>
          <Text style={summaryP}>Combined target amount</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Saved">
            <SummaryIcon icon={Target} tone="blue" />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalSaved)}</Text>
          <Text style={summaryP}>Amount saved so far</Text>
        </View>
      </View>

      {goals.length === 0 ? (
        <View style={[panel, { padding: 35 }]}>
          <Text style={{ ...font(13, 400, C.muted), textAlign: 'center' }}>No savings goals yet. Click "Add Goal" to create your first one.</Text>
        </View>
      ) : (
        // .goals-grid (673-677, one column at 700 px 738-742): gap 20
        <View style={{ gap: 20 }}>
          {goals.map((goal) => {
            const progress = Math.min((Number(goal.saved) / Number(goal.target)) * 100, 100);
            return (
              <View key={goal.id} style={[panel, { minWidth: 0 }]}>
                {/* .goal-card-header (683-688): a row, space-between, centred, margin-bottom 20 */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  {/* .goal-icon (690-698): 42 x 42, #eef2ff, #315efb, radius 11 */}
                  <View style={{ width: 42, height: 42, borderRadius: 11, backgroundColor: C.activeBg, alignItems: 'center', justifyContent: 'center' }}>
                    <Target size={21} color={C.brand} />
                  </View>
                  {/* .goal-actions (700-703): a row, gap 8 */}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <ActionButton label={`Edit ${goal.name}`} onPress={() => openEditModal(goal)}>
                      <Pencil size={15} color={C.iconBtn} />
                    </ActionButton>
                    <ActionButton label={`Delete ${goal.name}`} onPress={() => deleteGoal(goal.id)}>
                      <Trash2 size={15} color={C.red} />
                    </ActionButton>
                  </View>
                </View>
                {/* .goal-card h3 (705-708): 16px, margin-bottom 18 */}
                <Text accessibilityRole="header" style={[font(16, 700), { marginBottom: 18 }]}>{goal.name}</Text>
                {/* .goal-amounts (710-724): a row on the baseline, gap 7, margin-bottom 15; strong 22px; span #929bad 12px */}
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7, marginBottom: 15 }}>
                  <Text style={font(22, 700)}>₹{toLocaleIN(Number(goal.saved))}</Text>
                  <Text style={font(12, 400, C.muted)}>of ₹{toLocaleIN(Number(goal.target))}</Text>
                </View>
                <ProgressTrack pct={progress} label={`${goal.name} progress`} />
                {/* .goal-progress-text (726-730): 12px #929bad, margin-top 12 */}
                <Text style={[font(12, 400, C.muted), { marginTop: 12 }]}>{progress.toFixed(1)}% completed</Text>
              </View>
            );
          })}
        </View>
      )}
    </Shell>
  );
}
