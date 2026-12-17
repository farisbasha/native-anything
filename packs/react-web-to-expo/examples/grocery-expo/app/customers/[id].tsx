// Port of src/pages/CustomerDetail.jsx (route `/customers/:id`, routing.01).
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { useToast } from '../../src/toast';
import { Shell, go, goBack } from '../../src/components/Shell';
import { PageHeader } from '../../src/components/PageHeader';
import { Btn, Card, CardHead, EmptyState, StatusBadge, BADGE_TEXT, statusLabel } from '../../src/components/ui';
import { Modal, ConfirmDialog } from '../../src/components/Modal';
import { CustomerForm } from '../../src/components/forms';
import { Table, TD, TD_STRONG, txt, type Row } from '../../src/components/table';
import { money, formatDate, num, initials } from '../../src/utils/format';
import { R, font } from '../../src/theme';
import type { CustomerInput } from '../../src/store';

const STAT_VALUE = font(30, 400, 1.05, { serif: true, em: -0.02 });
const STAT_LABEL = font(10.5, 600, 1.5, { em: 0.08, upper: true });
const DT = font(10.5, 400, 1.5, { em: 0.07, upper: true });
const DD = font(13.5, 500);

/** A standalone `.stat-card`: surface, border, radius 14, padding 18 18 16, a column with gap 12 and space-between. */
function PlainStat({ icon, value, label }: { icon: string; value: string; label: string }) {
  const t = useStore().theme;
  return (
    <View
      style={{
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: R.card,
        paddingTop: 18,
        paddingHorizontal: 18,
        paddingBottom: 16,
        rowGap: 12,
        justifyContent: 'space-between',
        shadowColor: '#0b0b0d',
        shadowOpacity: 0.04,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      }}
    >
      <Text style={[font(14), { opacity: 0.75, color: t.text }]}>{icon}</Text>
      <View>
        <Text style={[STAT_VALUE, { color: t.text }]}>{value}</Text>
        <Text style={[STAT_LABEL, { color: t.textMuted }]}>{label}</Text>
      </View>
    </View>
  );
}

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { customers, bills, settings, updateCustomer, deleteCustomer, customerStats, theme: t } = useStore();
  const sym = settings.currencySymbol;
  const customer = customers.find((c) => c.id === id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!customer) {
    return (
      <Shell>
        <EmptyState
          icon="🔍"
          title="Customer not found"
          message="This customer may have been removed."
          action={<Btn label="Back to customers" variant="primary" link onPress={() => goBack('/customers')} />}
        />
      </Shell>
    );
  }

  const stats = customerStats(customer.id);
  const customerBills = [...bills].filter((b) => b.customerId === customer.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const handleEdit = (data: CustomerInput) => {
    updateCustomer(customer.id, data);
    toast.success('Customer updated');
    setEditing(false);
  };
  const handleDelete = () => {
    deleteCustomer(customer.id);
    toast.success(`Customer "${customer.name}" removed`);
    goBack('/customers');
  };

  const details: [string, string][] = [
    ['Phone', customer.phone || '—'],
    ['Email', customer.email || '—'],
    ['Address', customer.address || '—'],
    ['City', customer.city || '—'],
    ['State', customer.state || '—'],
    ['Pincode', customer.pincode || '—'],
    ['GSTIN', customer.gstin || '—'],
    ['Notes', customer.notes || '—'],
    ['Customer since', formatDate(customer.createdAt)],
    ['Last visit', stats.lastVisit ? formatDate(stats.lastVisit) : '—'],
  ];

  const rows: Row[] = customerBills.map((b) => {
    const bal = num(b.balance) > 0 ? money(b.balance, sym) : '—';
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
        { node: <Text style={[TD, { color: t.textMuted }]}>{formatDate(b.date)}</Text>, spec: txt(formatDate(b.date)) },
        { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(b.total, sym)}</Text>, spec: txt(money(b.total, sym), TD_STRONG) },
        { node: <Text style={[TD, { color: t.text }]}>{bal}</Text>, spec: txt(bal) },
        { node: <StatusBadge status={b.status} />, spec: { t: 'row', c: [txt(statusLabel(b.status), BADGE_TEXT, true)], gap: 0, pad: 20 } },
      ],
    };
  });

  const overlay = (
    <>
      {editing ? (
        <Modal title="Edit customer" onClose={() => setEditing(false)} size="lg">
          <CustomerForm initial={customer} existing={customers} onSubmit={handleEdit} onCancel={() => setEditing(false)} />
        </Modal>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title="Remove customer?"
          message={`"${customer.name}" will be removed. ${stats.billCount} past bill(s) are kept with saved details.`}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
    </>
  );

  return (
    <Shell overlay={overlay}>
      <PageHeader
        title={customer.name}
        subtitle={customer.gstin ? `GSTIN ${customer.gstin}` : 'Customer profile'}
        icon={initials(customer.name)}
        actions={
          <>
            <Btn label="← Back" variant="ghost" hero link onPress={() => goBack('/customers')} />
            <Btn label="✏️ Edit" variant="ghost" hero onPress={() => setEditing(true)} />
            <Btn label="🗑️ Delete" variant="ghostDanger" hero onPress={() => setConfirmDelete(true)} />
            <Btn label="+ New bill" variant="primary" link onPress={() => go(`/billing?customer=${customer.id}`)} />
          </>
        }
      />

      {/* `.stat-grid`: repeat(auto-fit, minmax(220px, 1fr)) is one column at 356 dp of content (stack.01). */}
      <View style={{ rowGap: 12 }}>
        <PlainStat icon="🧾" value={String(stats.billCount)} label="Total bills" />
        <PlainStat icon="💰" value={money(stats.totalSpent, sym)} label="Total spent" />
        <PlainStat icon="✅" value={money(stats.totalPaid, sym)} label="Total paid" />
        <PlainStat icon="⏳" value={money(stats.balance, sym)} label="Outstanding" />
      </View>

      {/* `.grid-2` is one column at <= 860 px, gap 18. */}
      <View style={{ rowGap: 18 }}>
        <Card>
          <CardHead title="Contact details" />
          {/* `.detail-list`: one column at <= 860 px, row gap 12 */}
          <View style={{ rowGap: 12 }}>
            {details.map(([k, v]) => (
              <View key={k}>
                <Text style={[DT, { color: t.textFaint }]}>{k}</Text>
                <Text style={[DD, { color: t.text, marginTop: 2 }]}>{v}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Card>
          <CardHead title="Billing history" />
          {customerBills.length === 0 ? (
            <EmptyState icon="🧾" title="No bills yet" message="Bills created for this customer will appear here." />
          ) : (
            <Table headers={['Invoice', 'Date', 'Total', 'Balance', 'Status']} rows={rows} padV={9} padH={12} />
          )}
        </Card>
      </View>
    </Shell>
  );
}
