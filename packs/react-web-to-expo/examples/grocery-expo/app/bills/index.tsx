// Port of src/pages/Bills.jsx (route `/bills`, routing.01).
import { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { useStore } from '../../src/store';
import { useToast } from '../../src/toast';
import { Shell, go } from '../../src/components/Shell';
import { PageHeader } from '../../src/components/PageHeader';
import { SearchInput } from '../../src/components/widgets';
import { Btn, Card, EmptyState, Select, StatusBadge, BADGE_TEXT, statusLabel } from '../../src/components/ui';
import { ConfirmDialog } from '../../src/components/Modal';
import { Table, TD, TD_STRONG, txt, type Row } from '../../src/components/table';
import { Toolbar, GROW, TableCard, RowActions, rowActionsSpec, DateField } from '../../src/components/page';
import { money, formatDate, num } from '../../src/utils/format';
import { downloadCsv } from '../../src/utils/csv';
import { font } from '../../src/theme';
import type { Bill } from '../../src/types';

const STATUSES = [
  { value: 'all', label: 'All statuses' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'unpaid', label: 'Unpaid' },
];
/** `.tfoot-total td { font-weight: 700 }` */
const FOOT = font(13.5, 700);
const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export default function Bills() {
  const { bills, settings, deleteBill, theme: t } = useStore();
  const toast = useToast();
  const sym = settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [payment, setPayment] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Bill | null>(null);

  // A date input's value is '' until a whole date is entered.
  const fromIso = isIso(from) ? from : '';
  const toIso = isIso(to) ? to : '';

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...bills]
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
      .filter((b) => {
        if (status !== 'all' && b.status !== status) return false;
        if (payment !== 'all' && b.paymentMethod !== payment) return false;
        if (fromIso && (b.date || '') < fromIso) return false;
        if (toIso && (b.date || '') > toIso) return false;
        if (!q) return true;
        return [b.invoiceNo, b.customerName, b.customerPhone, b.paymentMethod].filter(Boolean).some((f) => String(f).toLowerCase().includes(q));
      });
  }, [bills, search, status, payment, fromIso, toIso]);

  const totals = useMemo(
    () => ({
      total: rows.reduce((s, b) => s + num(b.total), 0),
      paid: rows.reduce((s, b) => s + num(b.amountPaid), 0),
      balance: rows.reduce((s, b) => s + num(b.balance), 0),
    }),
    [rows],
  );

  const paymentOptions = useMemo(
    () => ['all', ...[...new Set(bills.map((b) => b.paymentMethod).filter(Boolean))].sort()].map((p) => ({ value: p, label: p === 'all' ? 'All payments' : p })),
    [bills],
  );

  const exportCsv = () => {
    const headers = ['Invoice No', 'Date', 'Customer', 'Phone', 'Items', 'Subtotal', 'Discount', 'Tax', 'Shipping', 'Total', 'Paid', 'Balance', 'Status', 'Payment Method'];
    const data = rows.map((b) => [
      b.invoiceNo, b.date, b.customerName, b.customerPhone, (b.items || []).length,
      num(b.subtotal).toFixed(2), num(b.discountAmount).toFixed(2), num(b.taxAmount).toFixed(2), num(b.shipping).toFixed(2),
      num(b.total).toFixed(2), num(b.amountPaid).toFixed(2), num(b.balance).toFixed(2), b.status, b.paymentMethod,
    ]);
    downloadCsv(`bills-${new Date().toISOString().slice(0, 10)}`, headers, data);
    toast.success(`Exported ${rows.length} bill${rows.length === 1 ? '' : 's'}`);
  };

  const handleDelete = (b: Bill) => {
    deleteBill(b.id);
    toast.success(`Bill ${b.invoiceNo} deleted · stock restored`);
    setConfirmDelete(null);
  };

  const muted = { color: t.textMuted };
  const tableRows: Row[] = rows.map((b) => {
    const items = String((b.items || []).length);
    const owing = num(b.balance) > 0;
    return {
      key: b.id,
      cells: [
        {
          node: (
            <Text accessibilityRole="link" onPress={() => go(`/bills/${b.id}`)} style={[TD_STRONG, { color: t.accent }]}>
              {b.invoiceNo}
            </Text>
          ),
          spec: txt(b.invoiceNo, TD_STRONG),
        },
        { node: <Text style={[TD, muted]}>{formatDate(b.date)}</Text>, spec: txt(formatDate(b.date)) },
        { node: <Text style={[TD, { color: t.text }]}>{b.customerName}</Text>, spec: txt(b.customerName) },
        { node: <Text style={[TD, muted]}>{items}</Text>, spec: txt(items) },
        { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(b.total, sym)}</Text>, spec: txt(money(b.total, sym), TD_STRONG) },
        { node: <Text style={[TD, muted]}>{money(b.amountPaid, sym)}</Text>, spec: txt(money(b.amountPaid, sym)) },
        owing
          ? { node: <Text style={[TD, { color: t.danger }]}>{money(b.balance, sym)}</Text>, spec: txt(money(b.balance, sym)) }
          : { node: <Text style={[TD, { color: t.text }]}>—</Text>, spec: txt('—') },
        { node: <Text style={[TD, muted]}>{b.paymentMethod}</Text>, spec: txt(b.paymentMethod) },
        { node: <StatusBadge status={b.status} />, spec: { t: 'row', c: [txt(statusLabel(b.status), BADGE_TEXT, true)], gap: 0, pad: 20 } },
        {
          node: (
            <RowActions
              actions={[
                { label: '👁️', onPress: () => go(`/bills/${b.id}`) },
                { label: '✏️', link: true, onPress: () => go(`/billing/${b.id}`) },
                { label: '🗑️', variant: 'ghostDanger', onPress: () => setConfirmDelete(b) },
              ]}
            />
          ),
          spec: rowActionsSpec(['👁️', '✏️', '🗑️']),
        },
      ],
    };
  });

  const footText = (s: string) => ({ node: <Text style={[FOOT, { color: t.text }]}>{s}</Text>, spec: txt(s, FOOT) });
  const foot: Row = {
    key: 'foot',
    cells: [
      // `colSpan={4}`: "Totals (" and the count are one string (text.09)
      { ...footText(`Totals (${rows.length})`), span: 4 },
      footText(money(totals.total, sym)),
      footText(money(totals.paid, sym)),
      footText(money(totals.balance, sym)),
      { node: null, spec: txt(''), span: 3 },
    ],
  };

  const overlay = confirmDelete ? (
    <ConfirmDialog
      title="Delete bill?"
      message={`Invoice ${confirmDelete.invoiceNo} for ${money(confirmDelete.total, sym)} will be removed and stock restored.`}
      onConfirm={() => handleDelete(confirmDelete)}
      onCancel={() => setConfirmDelete(null)}
    />
  ) : null;

  return (
    <Shell overlay={overlay}>
      <PageHeader
        title="Bills"
        subtitle={`${bills.length} invoice${bills.length === 1 ? '' : 's'} · sales history`}
        icon="📄"
        actions={
          <>
            <Btn label="⬇ Export CSV" variant="ghost" hero onPress={exportCsv} disabled={rows.length === 0} />
            <Btn label="+ New Bill" variant="primary" link onPress={() => go('/billing')} />
          </>
        }
      />

      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search invoice, customer, phone…" style={GROW} />
        <Select value={status} options={STATUSES} onChange={setStatus} label="Status" auto minWidth={140} />
        <Select value={payment} options={paymentOptions} onChange={setPayment} label="Payment method" auto minWidth={140} />
        <DateField value={from} onChange={setFrom} label="From date" />
        <DateField value={to} onChange={setTo} label="To date" />
      </Toolbar>

      {bills.length === 0 ? (
        <Card>
          <EmptyState
            icon="🧾"
            title="No bills yet"
            message="Create your first bill to start tracking sales."
            action={<Btn label="+ New Bill" variant="primary" link onPress={() => go('/billing')} />}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon="🔍" title="No matches" message="No bills match your filters." />
        </Card>
      ) : (
        <TableCard>
          <Table
            headers={['Invoice', 'Date', 'Customer', 'Items', 'Total', 'Paid', 'Balance', 'Payment', 'Status', 'Actions']}
            rows={tableRows}
            foot={foot}
            padV={12}
            padH={14}
            edgePad={20}
          />
        </TableCard>
      )}
    </Shell>
  );
}
