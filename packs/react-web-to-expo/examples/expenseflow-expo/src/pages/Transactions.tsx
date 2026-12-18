// Port of src/pages/Transactions.jsx. Styles: index.css 163-187, 202-259, 455-525, 1146-1171, 1414-1476. `.page-container`,
// `.page-header`, `.header-actions`, `.primary-button`, `.secondary-button`, `.transaction-actions`, `.form-grid`, `.form-group` and
// `.empty-state` (outside `.category-section`) have no rule in index.css: block flow and user-agent controls.
import { useState } from 'react';
import { Alert, Pressable, Share, Text, TextInput, View } from 'react-native';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Download,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { Shell } from '../components/Shell';
import {
  Checkbox,
  DateField,
  ExportButton,
  Field,
  PlainButton,
  SelectField,
  Table,
  modalSelect,
  panel,
  summaryCard,
  summaryH2,
  summaryP,
  uaInput,
} from '../components/ui';
import { useStore, type Transaction } from '../lib/store';
import { toLocaleIN } from '../lib/format';
import { convertTransactionsToCSV } from '../utils/csvUtils';
import { C, descent, font, normalLine } from '../theme';

const emptyForm = { title: '', category: '', date: '', amount: '', type: 'expense' };

const SORTS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'amount-high', label: 'Highest Amount' },
  { value: 'amount-low', label: 'Lowest Amount' },
  { value: 'title', label: 'Alphabetical' },
];

export default function Transactions() {
  const { transactions, setTransactions, categories } = useStore();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<Transaction['id'] | null>(null);
  const [selected, setSelected] = useState<Transaction['id'][]>([]);
  const [form, setForm] = useState(emptyForm);

  const filtered = transactions
    .filter((item) => {
      const searchTerm = search.toLowerCase();
      const matchesSearch = item.title.toLowerCase().includes(searchTerm) || item.category.toLowerCase().includes(searchTerm);
      const matchesFilter = filter === 'all' || item.type === filter;
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
      const matchesStartDate = !startDate || item.date >= startDate;
      const matchesEndDate = !endDate || item.date <= endDate;
      const amount = Number(item.amount);
      const matchesMinAmount = minAmount === '' || amount >= Number(minAmount);
      const matchesMaxAmount = maxAmount === '' || amount <= Number(maxAmount);
      return matchesSearch && matchesFilter && matchesCategory && matchesStartDate && matchesEndDate && matchesMinAmount && matchesMaxAmount;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.date.localeCompare(b.date);
        case 'amount-high':
          return Number(b.amount) - Number(a.amount);
        case 'amount-low':
          return Number(a.amount) - Number(b.amount);
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return b.date.localeCompare(a.date);
      }
    });

  const totalIncome = filtered.filter((i) => i.type === 'income').reduce((t, i) => t + Number(i.amount), 0);
  const totalExpenses = filtered.filter((i) => i.type === 'expense').reduce((t, i) => t + Number(i.amount), 0);
  const totalTransactions = filtered.length;
  const totalAmount = filtered.reduce((t, i) => t + Number(i.amount), 0);
  const averageTransaction = totalTransactions > 0 ? totalAmount / totalTransactions : 0;
  const highest = filtered.length > 0 ? filtered.reduce((h, i) => (Number(i.amount) > Number(h.amount) ? i : h)) : null;
  const lowest = filtered.length > 0 ? filtered.reduce((l, i) => (Number(i.amount) < Number(l.amount) ? i : l)) : null;

  const formatCurrency = (amount: number) => `₹${toLocaleIN(Number(amount), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const toggleOne = (id: Transaction['id']) => setSelected((p) => (p.includes(id) ? p.filter((s) => s !== id) : [...p, id]));
  const allVisibleSelected = filtered.length > 0 && filtered.every((item) => selected.includes(item.id));
  const toggleAll = () => {
    const visibleIds = filtered.map((item) => item.id);
    if (allVisibleSelected) setSelected((p) => p.filter((id) => !visibleIds.includes(id)));
    else setSelected((p) => [...new Set([...p, ...visibleIds])]);
  };

  const deleteSelected = () => {
    if (selected.length === 0) return;
    Alert.alert(`Delete ${selected.length} selected transaction(s)?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'OK',
        onPress: () => {
          setTransactions((p) => p.filter((item) => !selected.includes(item.id)));
          setSelected([]);
        },
      },
    ]);
  };

  const deleteTransaction = (id: Transaction['id']) => {
    Alert.alert('Are you sure you want to delete this transaction?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'OK',
        onPress: () => {
          setTransactions((p) => p.filter((item) => item.id !== id));
          setSelected((p) => p.filter((s) => s !== id));
        },
      },
    ]);
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.category || !form.date || !form.amount || Number(form.amount) <= 0) {
      Alert.alert('Please fill in all fields with valid values.');
      return;
    }
    if (editingId !== null) {
      setTransactions((p) => p.map((item) => (item.id === editingId ? { ...item, ...form, title: form.title.trim(), amount: Number(form.amount) } : item)));
    } else {
      setTransactions((p) => [{ id: Date.now(), ...form, title: form.title.trim(), amount: Number(form.amount) }, ...p]);
    }
    resetForm();
  };

  const handleEdit = (item: Transaction) => {
    setForm({ title: item.title, category: item.category, date: item.date, amount: String(item.amount), type: item.type });
    setEditingId(item.id);
    setShowForm(true);
  };

  // downloadTransactionsCSV builds a file and clicks a link; a phone has no download folder in this port: the same CSV goes to the share sheet
  const handleExportCSV = () => {
    if (transactions.length === 0) return;
    Share.share({ title: `expenseflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`, message: convertTransactionsToCSV(transactions) }).catch(() => undefined);
  };
  // the file picker has no counterpart without a new package (PORT-LOG gaps)
  const handleImportCSV = () => Alert.alert('Import CSV', 'Choosing a file is not available in this port.');

  const resetFilters = () => {
    setSearch('');
    setFilter('all');
    setCategoryFilter('all');
    setSortBy('newest');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
  };

  const formCategories = categories.filter((c) => c.type === 'both' || c.type === form.type);

  return (
    <Shell>
      {/* .page-header: block flow; h1 2em = 32px bold, p 16px */}
      <View>
        <Text accessibilityRole="header" style={font(32, 700)}>Transactions</Text>
        <Text style={font(16, 400)}>Manage your income and expenses</Text>
      </View>
      {/* .header-actions: no rule, so its buttons flow inline and wrap like words (no white space between them in the JSX) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <ExportButton label="Export CSV" icon={Download} onPress={handleExportCSV} />
        <ExportButton label="Import CSV" icon={Upload} onPress={handleImportCSV} />
        <PlainButton
          label="Add Transaction"
          icon={Plus}
          onPress={() => {
            setEditingId(null);
            setForm(emptyForm);
            setShowForm(true);
          }}
        />
      </View>

      {/* .transaction-summary-grid (1416-1421) at 600 px (1467-1471): one column, gap 12, margin-bottom 24 */}
      <View style={{ gap: 12, marginBottom: 24 }}>
        <StatCard label="Total Transactions" icon={Receipt} value={String(totalTransactions)} text="Matching transactions" />
        <StatCard label="Total Income" icon={TrendingUp} value={formatCurrency(totalIncome)} text="Money received" />
        <StatCard label="Total Expenses" icon={TrendingDown} value={formatCurrency(totalExpenses)} text="Money spent" />
        <StatCard label="Average Transaction" icon={Calculator} value={formatCurrency(averageTransaction)} text="Average transaction amount" />
        <StatCard label="Highest Transaction" icon={ArrowUpRight} value={highest ? formatCurrency(highest.amount) : formatCurrency(0)} text={highest ? highest.title : 'No transactions'} />
        <StatCard label="Lowest Transaction" icon={ArrowDownRight} value={lowest ? formatCurrency(lowest.amount) : formatCurrency(0)} text={lowest ? lowest.title : 'No transactions'} />
      </View>

      {showForm ? (
        <View style={[panel, { marginBottom: 0 }]}>
          {/* .panel-header (277-282): a row, space-between, centred, margin-bottom 23; h2 1.5em = 24px bold */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 23 }}>
            <Text accessibilityRole="header" style={font(24, 700)}>{editingId !== null ? 'Edit Transaction' : 'Add Transaction'}</Text>
            <IconButton label="Close form" icon={X} size={18} onPress={resetForm} lineSize={16} />
          </View>
          {/* .form-grid / .form-group: no rule; a label (inline) then its field. The intrinsic width of an unstyled input has no rule (form.08) */}
          <View style={{ gap: 8 }}>
            <FormRow label="Description">
              <Field look={uaInput} label="Description" placeholder="e.g. Grocery shopping" value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
            </FormRow>
            <FormRow label="Category">
              <SelectField
                look={{ ...uaInput, fontSize: 13.333 }}
                label="Category"
                value={form.category}
                options={[{ value: '', label: 'Select Category' }, ...formCategories.map((c) => ({ value: c.name, label: c.name }))]}
                onChange={(category) => setForm({ ...form, category })}
              />
            </FormRow>
            <FormRow label="Date">
              <DateField look={uaInput} label="Date" value={form.date} onChange={(date) => setForm({ ...form, date })} />
            </FormRow>
            <FormRow label="Amount (₹)">
              <Field look={uaInput} label="Amount (₹)" placeholder="Enter amount" keyboardType="decimal-pad" value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} />
            </FormRow>
            <FormRow label="Type">
              <SelectField
                look={{ ...uaInput, fontSize: 13.333 }}
                label="Type"
                value={form.type}
                options={[
                  { value: 'expense', label: 'Expense' },
                  { value: 'income', label: 'Income' },
                ]}
                onChange={(type) => setForm({ ...form, type, category: '' })}
              />
            </FormRow>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
            <PlainButton label="Cancel" onPress={resetForm} />
            <PlainButton label={editingId !== null ? 'Save Changes' : 'Add Transaction'} onPress={handleSubmit} />
          </View>
        </View>
      ) : null}

      {/* .transaction-controls (455-460) at 600 px (588-594): a column, items stretched, gap 15, margin-bottom 20 */}
      <View style={{ gap: 15, marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: C.white, borderWidth: 1, borderColor: C.sidebarBorder, borderRadius: 9, paddingVertical: 11, paddingHorizontal: 13 }}>
          <Search size={18} color={C.muted} />
          <TextInput
            accessibilityLabel="Search transactions..."
            placeholder="Search transactions..."
            placeholderTextColor={C.placeholder}
            value={search}
            onChangeText={setSearch}
            style={{ ...font(12, 400, C.fieldText), lineHeight: undefined, width: 115, height: normalLine(12), padding: 0 }}
          />
        </View>
        <SelectField
          look={modalSelect}
          value={filter}
          options={[
            { value: 'all', label: 'All Transactions' },
            { value: 'income', label: 'Income' },
            { value: 'expense', label: 'Expenses' },
          ]}
          onChange={setFilter}
        />
        <SelectField
          look={modalSelect}
          value={categoryFilter}
          options={[{ value: 'all', label: 'All Categories' }, ...categories.map((c) => ({ value: c.name, label: c.name }))]}
          onChange={setCategoryFilter}
        />
        <SelectField look={modalSelect} value={sortBy} options={SORTS} onChange={setSortBy} />
        <DateField look={uaInput} label="Start date" value={startDate} onChange={setStartDate} />
        <DateField look={uaInput} label="End date" value={endDate} onChange={setEndDate} />
        <Field look={uaInput} label="Minimum amount" placeholder="Min amount" keyboardType="decimal-pad" value={minAmount} onChangeText={setMinAmount} />
        <Field look={uaInput} label="Maximum amount" placeholder="Max amount" keyboardType="decimal-pad" value={maxAmount} onChangeText={setMaxAmount} />
      </View>

      {/* .transaction-actions: no rule; its buttons flow inline */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <ExportButton label="Reset Filters" onPress={resetFilters} />
        {selected.length > 0 ? (
          // .delete-action (516-518) on a user-agent button: red text, 16 px icon on the baseline
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete Selected (${selected.length})`}
            onPress={deleteSelected}
            style={{ flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'flex-start', borderWidth: 2, borderColor: C.buttonBorder, backgroundColor: C.buttonFace }}
          >
            <View style={{ marginBottom: descent(16) }}>
              <Trash2 size={16} color={C.red} />
            </View>
            <Text style={font(16, 400, C.red)}>Delete Selected ({selected.length})</Text>
          </Pressable>
        ) : null}
      </View>

      {/* .transaction-table-panel (471-473): .panel with padding 20 */}
      <View style={[panel, { padding: 20 }]}>
        {/* .panel-header: h2 1.5em = 24px bold and the count, 16px; both shrink in the row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 23 }}>
          <Text accessibilityRole="header" style={[font(24, 700), { flexShrink: 1 }]}>All Transactions</Text>
          <Text style={[font(16, 400), { flexShrink: 1 }]}>{filtered.length} transactions</Text>
        </View>
        <Table
          padH={12}
          headBorder={C.cardBorder}
          rowBorder={C.rowBorder}
          // th: padding 15px 12px (489); the tallest header cell is the 13 px checkbox on the baseline of a 12 px line
          headerHeight={13 + descent(12) + 30 + 1}
          // td: padding 17px 12px (494); the tallest cell is .icon-button: padding 11 + border 1 around a 16 px icon on a 12 px line
          rowHeight={16 + descent(12) + 24 + 34 + 1}
          spanRow={
            filtered.length === 0 ? (
              <View style={{ paddingVertical: 17, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: C.rowBorder }}>
                <Text style={font(12, 400)}>No transactions found.</Text>
              </View>
            ) : undefined
          }
          columns={[
            {
              key: 'select',
              header: <Checkbox label="Select all visible transactions" checked={allVisibleSelected} onPress={toggleAll} />,
              cells: filtered.map((item) => <Checkbox label={`Select ${item.title}`} checked={selected.includes(item.id)} onPress={() => toggleOne(item.id)} />),
            },
            { key: 'description', header: th('Description'), cells: filtered.map((item) => td(item.title)) },
            { key: 'category', header: th('Category'), cells: filtered.map((item) => td(item.category)) },
            { key: 'date', header: th('Date'), cells: filtered.map((item) => td(item.date)) },
            {
              key: 'amount',
              header: th('Amount'),
              // .income-text / .expense-text are only styled inside .report-monthly-panel (1369-1377): no colour here
              cells: filtered.map((item) => td(`${item.type === 'income' ? '+' : '-'}₹${toLocaleIN(Number(item.amount))}`)),
            },
            {
              key: 'actions',
              header: th('Actions'),
              cells: filtered.map((item) => (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <IconButton label="Edit transaction" icon={Pencil} size={16} onPress={() => handleEdit(item)} lineSize={12} />
                  <IconButton label="Delete transaction" icon={Trash2} size={16} onPress={() => deleteTransaction(item.id)} lineSize={12} color={C.red} />
                </View>
              )),
            },
          ]}
        />
      </View>
    </Shell>
  );
}

const th = (t: string) => <Text style={font(12, 600, C.muted)}>{t}</Text>;
const td = (t: string) => <Text style={font(12, 400)}>{t}</Text>;

/** A `.summary-card` with `.summary-card-header` (1437-1445): a row, centred, space-between, gap 10, #64748b, 14px 500; 20 px icon. */
function StatCard({ label, icon: Icon, value, text }: { label: string; icon: LucideIcon; value: string; text: string }) {
  return (
    <View style={summaryCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text style={[font(14, 500, C.secondary), { flexShrink: 1 }]}>{label}</Text>
        <Icon size={20} color={C.secondary} />
      </View>
      <Text style={summaryH2}>{value}</Text>
      <Text style={summaryP}>{text}</Text>
    </View>
  );
}

/** `.icon-button` (181-187): white, 1px #e9edf4, radius 9, padding 11, #657087; its icon sits on the baseline of the inherited line. */
function IconButton({ label, icon: Icon, size, onPress, lineSize, color = C.iconBtn }: { label: string; icon: LucideIcon; size: number; onPress: () => void; lineSize: number; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.sidebarBorder, borderRadius: 9, padding: 11, alignSelf: 'center' }}
    >
      <View style={{ paddingBottom: descent(lineSize) }}>
        <Icon size={size} color={color} />
      </View>
    </Pressable>
  );
}

function FormRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={font(16, 400)}>{label}</Text>
      {children}
    </View>
  );
}
