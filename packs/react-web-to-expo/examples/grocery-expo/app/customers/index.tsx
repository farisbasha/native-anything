// Port of src/pages/Customers.jsx (route `/customers`, routing.01).
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useStore } from '../../src/store';
import { useToast } from '../../src/toast';
import { Shell, go } from '../../src/components/Shell';
import { PageHeader } from '../../src/components/PageHeader';
import { SearchInput } from '../../src/components/widgets';
import { Btn, Card, EmptyState, Badge, Select, BADGE_TEXT } from '../../src/components/ui';
import { Modal, ConfirmDialog } from '../../src/components/Modal';
import { CustomerForm } from '../../src/components/forms';
import { Table, TD, TD_STRONG, SMALL, txt, type Row } from '../../src/components/table';
import { Toolbar, GROW, TableCard, RowActions, rowActionsSpec } from '../../src/components/page';
import { money, formatDate, initials } from '../../src/utils/format';
import { downloadCsv } from '../../src/utils/csv';
import { font } from '../../src/theme';
import type { Customer } from '../../src/types';
import type { CustomerInput } from '../../src/store';

const PAGE_SIZE = 10;
const SORTS = [
  { value: 'name', label: 'Sort: Name' },
  { value: 'recent', label: 'Sort: Recently added' },
  { value: 'spent', label: 'Sort: Total spent' },
  { value: 'bills', label: 'Sort: Most bills' },
  { value: 'balance', label: 'Sort: Outstanding dues' },
];
const AVATAR_TEXT = font(16, 400, 1.5, { serif: true });

export default function Customers() {
  const { customers, bills, settings, addCustomer, updateCustomer, deleteCustomer, customerStats, theme: t } = useStore();
  const toast = useToast();
  const sym = settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Customer | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const withStats = customers.map((c) => ({ ...c, stats: customerStats(c.id) }));
    const filtered = withStats.filter((c) => {
      if (!q) return true;
      return [c.name, c.phone, c.email, c.city, c.state, c.gstin, c.address]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q));
    });
    return filtered.sort((a, b) => {
      switch (sort) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'recent':
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        case 'spent':
          return b.stats.totalSpent - a.stats.totalSpent;
        case 'bills':
          return b.stats.billCount - a.stats.billCount;
        case 'balance':
          return b.stats.balance - a.stats.balance;
        default:
          return 0;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, search, sort, customerStats, bills]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleAdd = (data: CustomerInput) => {
    addCustomer(data);
    toast.success(`Customer "${data.name}" added`);
    setFormOpen(false);
  };
  const handleEdit = (data: CustomerInput) => {
    if (!editing) return;
    updateCustomer(editing.id, data);
    toast.success('Customer updated');
    setEditing(null);
  };
  const handleDelete = (customer: Customer) => {
    const stats = customerStats(customer.id);
    deleteCustomer(customer.id);
    toast.success(`Customer "${customer.name}" removed` + (stats.billCount ? ` (${stats.billCount} past bills kept)` : ''));
    setConfirmDelete(null);
  };

  const exportCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'GSTIN', 'Notes', 'Bills', 'Total Spent', 'Outstanding', 'Last Visit', 'Added'];
    const data = rows.map((c) => [
      c.name, c.phone, c.email, c.address, c.city, c.state, c.pincode, c.gstin, c.notes,
      c.stats.billCount, c.stats.totalSpent.toFixed(2), c.stats.balance.toFixed(2), c.stats.lastVisit, formatDate(c.createdAt),
    ]);
    downloadCsv(`customers-${new Date().toISOString().slice(0, 10)}`, headers, data);
    toast.success(`Exported ${rows.length} customer${rows.length === 1 ? '' : 's'}`);
  };

  const muted = { color: t.textMuted };
  const tableRows: Row[] = pageRows.map((c) => {
    const location = [c.city, c.state].filter(Boolean).join(', ') || '—';
    const dues = c.stats.balance > 0 ? money(c.stats.balance, sym) : null;
    const lastVisit = c.stats.lastVisit ? formatDate(c.stats.lastVisit) : '—';
    return {
      key: c.id,
      cells: [
        {
          // `.cell-customer`: flex, centred, gap 11: the 36 x 36 avatar, then the link and the GSTIN line
          node: (
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 11 }}>
              <View style={{ width: 36, height: 36, borderRadius: 6, backgroundColor: t.avatarBg, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[AVATAR_TEXT, { color: t.avatarFg }]}>{initials(c.name)}</Text>
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text accessibilityRole="link" onPress={() => go(`/customers/${c.id}`)} style={[TD_STRONG, { color: t.accent }]}>
                  {c.name}
                </Text>
                {c.gstin ? <Text style={[SMALL, muted]}>GSTIN {c.gstin}</Text> : null}
              </View>
            </View>
          ),
          spec: {
            t: 'row',
            gap: 11,
            c: [{ t: 'box', w: 36 }, { t: 'col', c: [txt(c.name, TD_STRONG), ...(c.gstin ? [txt(`GSTIN ${c.gstin}`, SMALL)] : [])] }],
          },
        },
        {
          node: (
            <View>
              {c.phone ? <Text style={[TD, { color: t.text }]}>{c.phone}</Text> : null}
              {c.email ? <Text style={[SMALL, muted]}>{c.email}</Text> : null}
              {!c.phone && !c.email ? <Text style={[TD, muted]}>—</Text> : null}
            </View>
          ),
          spec: { t: 'col', c: [...(c.phone ? [txt(c.phone)] : []), ...(c.email ? [txt(c.email, SMALL)] : []), ...(!c.phone && !c.email ? [txt('—')] : [])] },
        },
        { node: <Text style={[TD, muted]}>{location}</Text>, spec: txt(location) },
        { node: <Text style={[TD, { color: t.text }]}>{String(c.stats.billCount)}</Text>, spec: txt(String(c.stats.billCount)) },
        { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(c.stats.totalSpent, sym)}</Text>, spec: txt(money(c.stats.totalSpent, sym), TD_STRONG) },
        dues
          ? { node: <Badge tone="rose">{dues}</Badge>, spec: { t: 'row', c: [txt(dues, BADGE_TEXT, true)], gap: 0, pad: 20 } }
          : { node: <Text style={[TD, muted]}>—</Text>, spec: txt('—') },
        { node: <Text style={[TD, muted]}>{lastVisit}</Text>, spec: txt(lastVisit) },
        {
          node: (
            <RowActions
              actions={[
                { label: '🧾', onPress: () => go(`/billing?customer=${c.id}`) },
                { label: '✏️', onPress: () => setEditing(c) },
                { label: '🗑️', variant: 'ghostDanger', onPress: () => setConfirmDelete(c) },
              ]}
            />
          ),
          spec: rowActionsSpec(['🧾', '✏️', '🗑️']),
        },
      ],
    };
  });

  const overlay = (
    <>
      {formOpen ? (
        <Modal title="Add customer" onClose={() => setFormOpen(false)} size="lg">
          <CustomerForm existing={customers} onSubmit={handleAdd} onCancel={() => setFormOpen(false)} />
        </Modal>
      ) : null}
      {editing ? (
        <Modal title="Edit customer" onClose={() => setEditing(null)} size="lg">
          <CustomerForm initial={editing} existing={customers} onSubmit={handleEdit} onCancel={() => setEditing(null)} />
        </Modal>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title="Remove customer?"
          message={`"${confirmDelete.name}" will be removed from your customer list. Past bills are kept with their saved details.`}
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </>
  );

  return (
    <Shell overlay={overlay}>
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} customer${customers.length === 1 ? '' : 's'} · manage contacts & history`}
        icon="👥"
        actions={
          <>
            <Btn label="⬇ Export CSV" variant="ghost" hero onPress={exportCsv} disabled={rows.length === 0} />
            <Btn label="+ Add customer" variant="primary" onPress={() => setFormOpen(true)} />
          </>
        }
      />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, phone, email, city…"
          style={GROW}
        />
        <Select value={sort} options={SORTS} onChange={setSort} label="Sort customers" auto minWidth={140} />
      </Toolbar>

      {customers.length === 0 ? (
        <Card>
          <EmptyState
            icon="👥"
            title="No customers yet"
            message="Add your first customer to start tracking their purchases and billing history."
            action={<Btn label="+ Add customer" variant="primary" onPress={() => setFormOpen(true)} />}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon="🔍" title="No matches" message={`Nothing found for "${search}".`} />
        </Card>
      ) : (
        <TableCard>
          <Table
            headers={['Customer', 'Contact', 'Location', 'Bills', 'Total spent', 'Dues', 'Last visit', 'Actions']}
            rows={tableRows}
            padV={12}
            padH={14}
            edgePad={20}
          />
          {totalPages > 1 ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                columnGap: 10,
                paddingVertical: 14,
                paddingHorizontal: 20,
                borderTopWidth: 1,
                borderTopColor: t.border,
              }}
            >
              <Btn label="← Prev" size="sm" variant="ghost" disabled={currentPage <= 1} onPress={() => setPage(currentPage - 1)} />
              <Text style={[TD, muted]}>{`Page ${currentPage} of ${totalPages} · ${rows.length} results`}</Text>
              <Btn label="Next →" size="sm" variant="ghost" disabled={currentPage >= totalPages} onPress={() => setPage(currentPage + 1)} />
            </View>
          ) : null}
        </TableCard>
      )}
    </Shell>
  );
}
