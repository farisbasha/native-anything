// Port of src/pages/Recurring.jsx. Styles: index.css 437-586, 806-841 with the 600 px and 700 px rules.
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { CalendarDays, Pencil, Plus, Repeat, Trash2, Wallet, X } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import {
  ActionButton,
  AddButton,
  CardTop,
  DateField,
  Field,
  ModalLabel,
  PageHeading,
  PanelHeader,
  SelectField,
  SummaryIcon,
  Table,
  TransactionModal,
  emptyMessage,
  formError,
  modalInput,
  modalSelect,
  panel,
  summaryCard,
  summaryH2,
  summaryP,
} from '../components/ui';
import { useStore, type Payment } from '../lib/store';
import { toLocaleIN, todayISO } from '../lib/format';
import { C, font, normalLine } from '../theme';

const emptyPayment = { title: '', category: 'Utilities', amount: '', frequency: 'Monthly', nextDate: '' };
const categories = ['Rent', 'Utilities', 'Internet', 'Insurance', 'Subscriptions', 'Transport', 'Other'];
const frequencies = ['Weekly', 'Monthly', 'Yearly'];

/** .payment-status (814-835): inline-block pill, padding 6px 9px, radius 20, 10px 600, in three tones. */
const STATUS = {
  Overdue: { bg: '#fff0ee', fg: '#e35b4e' },
  'Due today': { bg: '#fff7e6', fg: '#c58a16' },
  Upcoming: { bg: '#e9f9f0', fg: '#16a36a' },
} as const;

export default function Recurring() {
  const { payments, setPayments } = useStore();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyPayment);
  const [error, setError] = useState('');

  const totalPayments = payments.length;
  const totalAmount = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const getDueStatus = (date: string): keyof typeof STATUS => {
    const dueDate = new Date(`${date}T00:00:00`);
    if (dueDate < today) return 'Overdue';
    if (dueDate.getTime() === today.getTime()) return 'Due today';
    return 'Upcoming';
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({ ...emptyPayment, nextDate: todayISO() });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (payment: Payment) => {
    setEditingId(payment.id);
    setForm({ title: payment.title, category: payment.category, amount: String(payment.amount), frequency: payment.frequency, nextDate: payment.nextDate });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = () => {
    // form.09: `required` / `min` stop the submit with the browser's bubble first (not in the page): Alert, not compared
    if (!form.title || form.amount.trim() === '' || !form.nextDate) {
      Alert.alert('Please fill out this field.');
      return;
    }
    if (Number(form.amount) < 0.01) {
      Alert.alert('Value must be greater than or equal to 0.01.');
      return;
    }
    const amount = Number(form.amount);
    if (!form.title.trim() || !Number.isFinite(amount) || amount <= 0 || !form.nextDate) {
      setError('Please enter valid payment details.');
      return;
    }
    const paymentData = { ...form, title: form.title.trim(), amount };
    if (editingId !== null) {
      setPayments((previous) => previous.map((payment) => (payment.id === editingId ? { ...payment, ...paymentData } : payment)));
    } else {
      setPayments((previous) => [...previous, { id: Date.now(), ...paymentData }]);
    }
    setShowModal(false);
    setForm(emptyPayment);
    setEditingId(null);
  };

  const deletePayment = (id: number) => {
    Alert.alert('Delete this recurring payment?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => setPayments((previous) => previous.filter((payment) => payment.id !== id)) },
    ]);
  };

  const dialog = showModal ? (
    <TransactionModal
      title={editingId !== null ? 'Edit Payment' : 'Add Recurring Payment'}
      closeLabel="Close"
      onClose={() => setShowModal(false)}
      closeContent={<X size={18} color={C.iconBtn} />}
    >
      <ModalLabel>Payment Name</ModalLabel>
      <Field look={modalInput} placeholder="e.g. Monthly Internet Bill" value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
      <ModalLabel>Category</ModalLabel>
      <SelectField look={modalSelect} value={form.category} options={categories.map((c) => ({ value: c, label: c }))} onChange={(category) => setForm({ ...form, category })} />
      <ModalLabel>Amount (₹)</ModalLabel>
      <Field look={modalInput} placeholder="e.g. 999" keyboardType="decimal-pad" value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} />
      <ModalLabel>Frequency</ModalLabel>
      <SelectField look={modalSelect} value={form.frequency} options={frequencies.map((f) => ({ value: f, label: f }))} onChange={(frequency) => setForm({ ...form, frequency })} />
      <ModalLabel>Next Due Date</ModalLabel>
      {/* form.05: the date field shows its value; no label is tied to it, so its name is its value as on the web */}
      <DateField look={modalInput} label={form.nextDate || undefined} value={form.nextDate} onChange={(nextDate) => setForm({ ...form, nextDate })} />
      {error ? <Text style={formError}>{error}</Text> : null}
      <AddButton label={editingId !== null ? 'Save Changes' : 'Add Payment'} center onPress={handleSubmit} style={{ marginTop: 16 }} />
    </TransactionModal>
  ) : null;

  // .transaction-table th (485-491): #929bad 12px 600, padding 15px 12px, 1px #edf0f5; td (493-498): padding 17px 12px, 12px, 1px #f0f2f6.
  // The tallest cell of a row is .table-actions: an .action-button is padding 8 around a 15 px icon (505-514).
  const th = (t: string) => <Text style={font(12, 600, C.muted)}>{t}</Text>;
  const td = (t: string) => <Text style={font(12, 400)}>{t}</Text>;
  const rows = payments.map((p) => ({ p, status: getDueStatus(p.nextDate) }));

  return (
    <Shell overlay={dialog}>
      <PageHeading title="Recurring Payments" text="Keep track of your regular bills and subscriptions.">
        <AddButton label="Add Payment" icon={Plus} iconSize={17} onPress={openAddModal} />
      </PageHeading>

      <View style={{ gap: 19, marginBottom: 25 }}>
        <View style={summaryCard}>
          <CardTop label="Active Payments">
            <SummaryIcon icon={Repeat} tone="blue" />
          </CardTop>
          <Text style={summaryH2}>{totalPayments}</Text>
          <Text style={summaryP}>Your recurring payment entries</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Payment Amount">
            <SummaryIcon icon={Wallet} tone="red" />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalAmount)}</Text>
          <Text style={summaryP}>Combined amount per billing cycle</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Overdue Payments">
            <SummaryIcon icon={CalendarDays} tone="red" />
          </CardTop>
          <Text style={summaryH2}>{payments.filter((payment) => getDueStatus(payment.nextDate) === 'Overdue').length}</Text>
          <Text style={summaryP}>Payments past their due date</Text>
        </View>
      </View>

      {/* .recurring-panel: .panel with padding 15 at 700 px (837-841) */}
      <View style={[panel, { padding: 15, minWidth: 0 }]}>
        <PanelHeader title="Your Recurring Payments" text="Manage your regular financial commitments." />
        {payments.length === 0 ? (
          <Text style={emptyMessage}>No recurring payments yet. Add your first payment.</Text>
        ) : (
          <Table
            padH={12}
            headBorder={C.cardBorder}
            rowBorder={C.rowBorder}
            headerHeight={normalLine(12) + 30 + 1}
            rowHeight={15 + 16 + 34 + 1}
            columns={[
              { key: 'payment', header: th('Payment'), cells: rows.map(({ p }) => <Text style={font(12, 700)}>{p.title}</Text>) },
              { key: 'category', header: th('Category'), cells: rows.map(({ p }) => td(p.category)) },
              { key: 'amount', header: th('Amount'), cells: rows.map(({ p }) => td(`₹${toLocaleIN(Number(p.amount))}`)) },
              { key: 'frequency', header: th('Frequency'), cells: rows.map(({ p }) => td(p.frequency)) },
              { key: 'next', header: th('Next Due'), cells: rows.map(({ p }) => td(p.nextDate)) },
              {
                key: 'status',
                header: th('Status'),
                cells: rows.map(({ status }) => (
                  <View style={{ backgroundColor: STATUS[status].bg, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 20 }}>
                    <Text style={font(10, 600, STATUS[status].fg)}>{status}</Text>
                  </View>
                )),
              },
              {
                key: 'actions',
                header: th('Actions'),
                cells: rows.map(({ p }) => (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <ActionButton label={`Edit ${p.title}`} onPress={() => openEditModal(p)}>
                      <Pencil size={15} color={C.iconBtn} />
                    </ActionButton>
                    <ActionButton label={`Delete ${p.title}`} onPress={() => deletePayment(p.id)}>
                      <Trash2 size={15} color={C.red} />
                    </ActionButton>
                  </View>
                )),
              },
            ]}
          />
        )}
      </View>
    </Shell>
  );
}
