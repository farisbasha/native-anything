// Port of src/pages/Budgets.jsx. Styles: index.css 437-453, 505-586, 596-648 with the 600 px and 700 px rules.
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import {
  ActionButton,
  AddButton,
  CardTop,
  Field,
  ModalLabel,
  PageHeading,
  ProgressTrack,
  SelectField,
  TransactionModal,
  modalInput,
  modalSelect,
  panel,
  summaryCard,
  summaryH2,
} from '../components/ui';
import { useStore, type Budget } from '../lib/store';
import { toLocaleIN } from '../lib/format';
import { C, font } from '../theme';

const categories = ['Food', 'Shopping', 'Transport', 'Utilities', 'Entertainment', 'Health', 'Education', 'Other'];

export default function Budgets() {
  const { budgets, setBudgets, transactions } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ category: 'Food', limit: '' });

  function getSpent(category: string) {
    return transactions
      .filter((item) => item.type === 'expense' && item.category.toLowerCase() === category.toLowerCase())
      .reduce((sum, item) => sum + item.amount, 0);
  }

  function openAddForm() {
    setEditingId(null);
    setForm({ category: 'Food', limit: '' });
    setShowForm(true);
  }

  function openEditForm(budget: Budget) {
    setEditingId(budget.id);
    setForm({ category: budget.category, limit: String(budget.limit) });
    setShowForm(true);
  }

  function handleSubmit() {
    // form.09: `required` and `min="0.01"` stop the submit with the browser's own bubble, which is not in the page: Alert, not compared
    if (form.limit.trim() === '') {
      Alert.alert('Please fill out this field.');
      return;
    }
    const limit = Number(form.limit);
    if (!Number.isFinite(limit) || limit <= 0) {
      Alert.alert('Enter a valid budget amount.');
      return;
    }
    const duplicate = budgets.some((budget) => budget.category.toLowerCase() === form.category.toLowerCase() && budget.id !== editingId);
    if (duplicate) {
      Alert.alert('A budget for this category already exists.');
      return;
    }
    if (editingId !== null) {
      setBudgets((current) => current.map((budget) => (budget.id === editingId ? { ...budget, ...form, limit } : budget)));
    } else {
      setBudgets((current) => [...current, { id: Date.now(), ...form, limit }]);
    }
    setShowForm(false);
    setEditingId(null);
  }

  function deleteBudget(id: number) {
    Alert.alert('Delete this budget?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => setBudgets((current) => current.filter((budget) => budget.id !== id)) },
    ]);
  }

  const totalBudget = budgets.reduce((sum, budget) => sum + budget.limit, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + getSpent(budget.category), 0);

  const dialog = showForm ? (
    <TransactionModal
      title={editingId !== null ? 'Edit Budget' : 'Create Budget'}
      closeLabel="Close form"
      onClose={() => setShowForm(false)}
      // the button's text: "×" in the button's inherited 16 px font, #657087
      closeContent={<Text style={font(16, 400, C.iconBtn)}>×</Text>}
    >
      <ModalLabel>Category</ModalLabel>
      <SelectField look={modalSelect} value={form.category} options={categories.map((c) => ({ value: c, label: c }))} onChange={(category) => setForm({ ...form, category })} />
      <ModalLabel>Monthly Limit (₹)</ModalLabel>
      <Field look={modalInput} placeholder="Enter budget limit" keyboardType="decimal-pad" value={form.limit} onChangeText={(limit) => setForm({ ...form, limit })} />
      {/* .submit-button (583-586): centred, margin-top 16 */}
      <AddButton label={editingId !== null ? 'Save Changes' : 'Create Budget'} center onPress={handleSubmit} style={{ marginTop: 16 }} />
    </TransactionModal>
  ) : null;

  return (
    <Shell overlay={dialog}>
      <PageHeading title="Budget Management" text="Plan your spending and stay within your limits.">
        <AddButton label="Create Budget" icon={Plus} iconSize={18} onPress={openAddForm} />
      </PageHeading>

      <View style={{ gap: 19, marginBottom: 25 }}>
        <View style={summaryCard}>
          <CardTop label="Total Budget">
            <Wallet size={20} color={C.navText} />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalBudget)}</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Spent" />
          <Text style={summaryH2}>₹{toLocaleIN(totalSpent)}</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Remaining" />
          <Text style={[summaryH2, { color: totalBudget - totalSpent < 0 ? C.red : C.green }]}>₹{toLocaleIN(totalBudget - totalSpent)}</Text>
        </View>
      </View>

      {/* .budget-grid (596-600, one column at 700 px 644-648): gap 20 */}
      <View style={{ gap: 20 }}>
        {budgets.map((budget) => {
          const spent = getSpent(budget.category);
          const percentage = (spent / budget.limit) * 100;
          const remaining = budget.limit - spent;
          const exceeded = percentage > 100;
          return (
            <View key={budget.id} style={panel}>
              {/* .budget-card-header (602-617): a row, centred, space-between, gap 10; h3 16px; p #929bad 12px, margin-top 6 */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flexShrink: 1 }}>
                  <Text accessibilityRole="header" style={font(16, 700)}>{budget.category}</Text>
                  <Text style={[font(12, 400, C.muted), { marginTop: 6 }]}>Monthly spending limit</Text>
                </View>
                {/* .table-actions (500-503): a row, gap 8 */}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <ActionButton label="Edit budget" onPress={() => openEditForm(budget)}>
                    <Pencil size={16} color={C.iconBtn} />
                  </ActionButton>
                  <ActionButton label="Delete budget" onPress={() => deleteBudget(budget.id)}>
                    <Trash2 size={16} color={C.red} />
                  </ActionButton>
                </View>
              </View>
              {/* .budget-card-amount (619-633): a row on the baseline, gap 8, margin 25px 0 18px; h2 25px; span #929bad 12px */}
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 25, marginBottom: 18 }}>
                <Text style={font(25, 700)}>₹{toLocaleIN(spent)}</Text>
                <Text style={font(12, 400, C.muted)}>of ₹{toLocaleIN(budget.limit)}</Text>
              </View>
              {/* .over-budget (640-642) */}
              <ProgressTrack pct={Math.min(percentage, 100)} color={exceeded ? C.red : C.brand} />
              {/* .budget-status (635-638): 12px, margin-top 14 */}
              <Text style={[font(12, 400, exceeded ? C.red : C.green), { marginTop: 14 }]}>
                {exceeded ? `Over budget by ₹${toLocaleIN(Math.abs(remaining))}` : `₹${toLocaleIN(remaining)} remaining`}
              </Text>
            </View>
          );
        })}
        {budgets.length === 0 ? (
          // .panel.empty-message: .empty-message (520-525) comes after .panel (209-215), so its padding 35 wins
          <View style={[panel, { padding: 35 }]}>
            <Text style={{ ...font(13, 400, C.muted), textAlign: 'center' }}>No budgets created yet. Create your first budget!</Text>
          </View>
        ) : null}
      </View>
    </Shell>
  );
}
