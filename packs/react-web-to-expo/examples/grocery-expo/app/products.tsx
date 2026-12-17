// Port of src/pages/Products.jsx (route `/products`, routing.01).
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../src/store';
import { useToast } from '../src/toast';
import { Shell } from '../src/components/Shell';
import { PageHeader } from '../src/components/PageHeader';
import { SearchInput } from '../src/components/widgets';
import { Btn, Card, EmptyState, Badge, Select, Checkbox, BADGE_TEXT } from '../src/components/ui';
import { Modal, ConfirmDialog } from '../src/components/Modal';
import { ProductForm } from '../src/components/forms';
import { Table, TD, TD_STRONG, SMALL, txt, type Row } from '../src/components/table';
import { Toolbar, GROW, TableCard, RowActions, rowActionsSpec } from '../src/components/page';
import { money, num } from '../src/utils/format';
import { downloadCsv } from '../src/utils/csv';
import { font } from '../src/theme';
import type { Product } from '../src/types';
import type { ProductInput } from '../src/store';

const SORTS = [
  { value: 'name', label: 'Sort: Name' },
  { value: 'price', label: 'Sort: Price' },
  { value: 'stock', label: 'Sort: Stock (low first)' },
  { value: 'category', label: 'Sort: Category' },
];
/** `button { font-family: inherit }` keeps the UA size 13.333 px; `.stock-btn { line-height: 1 }`. */
const STOCK_BTN_TEXT = font(40 / 3, 400, 1);
const STOCK_NUM = font(13.5, 600);

/** `color-mix(in srgb, c 45%, transparent)`: the same colour at 45 % of its alpha. */
function mix45(c: string): string {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  if (hex) return `rgba(${parseInt(hex[1], 16)}, ${parseInt(hex[2], 16)}, ${parseInt(hex[3], 16)}, 0.45)`;
  const rgba = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(c);
  if (rgba) return `rgba(${rgba[1]}, ${rgba[2]}, ${rgba[3]}, ${Math.round(Number(rgba[4]) * 0.45 * 1000) / 1000})`;
  return c;
}

export default function Products() {
  const { products, settings, addProduct, updateProduct, deleteProduct, adjustStock, lowStockProducts, theme: t } = useStore();
  const toast = useToast();
  const sym = settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [onlyLow, setOnlyLow] = useState(false);
  const [sort, setSort] = useState('name');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const categories = useMemo(() => ['all', ...[...new Set(products.map((p) => p.category).filter(Boolean))].sort()], [products]);

  const categoryOptions = useMemo(() => categories.map((c) => ({ value: c, label: c === 'all' ? 'All categories' : c })), [categories]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (onlyLow && !(num(p.stock) <= num(p.lowStock ?? settings.lowStockThreshold))) return false;
      if (!q) return true;
      return [p.name, p.sku, p.category, p.unit].filter(Boolean).some((f) => String(f).toLowerCase().includes(q));
    });
    return list.sort((a, b) => {
      switch (sort) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'price':
          return num(b.price) - num(a.price);
        case 'stock':
          return num(a.stock) - num(b.stock);
        case 'category':
          return (a.category || '').localeCompare(b.category || '');
        default:
          return 0;
      }
    });
  }, [products, search, category, onlyLow, sort, settings.lowStockThreshold]);

  const stockValue = useMemo(() => products.reduce((s, p) => s + num(p.price) * num(p.stock), 0), [products]);

  const handleAdd = (data: ProductInput) => {
    addProduct(data);
    toast.success(`Product "${data.name}" added`);
    setFormOpen(false);
  };
  const handleEdit = (data: ProductInput) => {
    if (!editing) return;
    updateProduct(editing.id, data);
    toast.success('Product updated');
    setEditing(null);
  };
  const handleDelete = (p: Product) => {
    deleteProduct(p.id);
    toast.success(`Product "${p.name}" removed`);
    setConfirmDelete(null);
  };

  const exportCsv = () => {
    const headers = ['Name', 'SKU', 'Category', 'Unit', 'Sale Price', 'Cost Price', 'Stock', 'Low-Stock At', 'Stock Value'];
    const data = rows.map((p) => [
      p.name, p.sku, p.category, p.unit, num(p.price).toFixed(2), num(p.cost).toFixed(2), p.stock,
      p.lowStock ?? settings.lowStockThreshold, (num(p.price) * num(p.stock)).toFixed(2),
    ]);
    downloadCsv(`inventory-${new Date().toISOString().slice(0, 10)}`, headers, data);
    toast.success(`Exported ${rows.length} product${rows.length === 1 ? '' : 's'}`);
  };

  const muted = { color: t.textMuted };
  const stockBtn = (label: string, onPress: () => void, disabled?: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 24,
        height: 24,
        borderWidth: 1,
        borderColor: t.borderStrong,
        backgroundColor: t.surface2,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text style={[STOCK_BTN_TEXT, { color: t.text }]}>{label}</Text>
    </Pressable>
  );

  const tableRows: Row[] = rows.map((p) => {
    const threshold = p.lowStock ?? settings.lowStockThreshold;
    const low = num(p.stock) <= num(threshold);
    const out = num(p.stock) <= 0;
    const cat = p.category || '—';
    const value = money(num(p.price) * num(p.stock), sym);
    const stockColor = out ? t.danger : low ? t.warn : t.text;
    return {
      key: p.id,
      style: out ? { backgroundColor: mix45(t.dangerLight) } : low ? { backgroundColor: mix45(t.warnLight) } : null,
      cells: [
        {
          node: (
            <View>
              <Text style={[TD_STRONG, { color: t.text }]}>{p.name}</Text>
              {p.sku ? <Text style={[SMALL, muted]}>{`SKU ${p.sku}`}</Text> : null}
            </View>
          ),
          spec: { t: 'col', c: [txt(p.name, TD_STRONG), ...(p.sku ? [txt(`SKU ${p.sku}`, SMALL)] : [])] },
        },
        { node: <Badge tone="gray">{cat}</Badge>, spec: { t: 'row', c: [txt(cat, BADGE_TEXT, true)], gap: 0, pad: 22 } },
        { node: <Text style={[TD, muted]}>{p.unit}</Text>, spec: txt(p.unit) },
        { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(p.price, sym)}</Text>, spec: txt(money(p.price, sym), TD_STRONG) },
        { node: <Text style={[TD, muted]}>{money(p.cost, sym)}</Text>, spec: txt(money(p.cost, sym)) },
        {
          node: (
            <View style={{ alignItems: 'flex-start' }}>
              {/* `.stock-cell`: inline-flex, gap 4, centred */}
              <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
                {stockBtn('−', () => adjustStock(p.id, -1), num(p.stock) <= 0)}
                <Text style={[STOCK_NUM, { minWidth: 28, textAlign: 'center', color: stockColor }]}>{String(p.stock)}</Text>
                {stockBtn('+', () => adjustStock(p.id, +1))}
              </View>
              {low ? <Text style={[SMALL, { color: t.warn }]}>{`low ≤ ${threshold}`}</Text> : null}
            </View>
          ),
          spec: {
            t: 'col',
            c: [{ t: 'row', gap: 4, c: [{ t: 'box', w: 24 }, { t: 'box', w: 28 }, { t: 'box', w: 24 }] }, ...(low ? [txt(`low ≤ ${threshold}`, SMALL)] : [])],
          },
        },
        { node: <Text style={[TD, muted]}>{value}</Text>, spec: txt(value) },
        {
          node: (
            <RowActions
              actions={[
                { label: '✏️', onPress: () => setEditing(p) },
                { label: '🗑️', variant: 'ghostDanger', onPress: () => setConfirmDelete(p) },
              ]}
            />
          ),
          spec: rowActionsSpec(['✏️', '🗑️']),
        },
      ],
    };
  });

  const overlay = (
    <>
      {formOpen ? (
        <Modal title="Add product" onClose={() => setFormOpen(false)} size="lg">
          <ProductForm onSubmit={handleAdd} onCancel={() => setFormOpen(false)} lowStockDefault={settings.lowStockThreshold} />
        </Modal>
      ) : null}
      {editing ? (
        <Modal title="Edit product" onClose={() => setEditing(null)} size="lg">
          <ProductForm initial={editing} onSubmit={handleEdit} onCancel={() => setEditing(null)} lowStockDefault={settings.lowStockThreshold} />
        </Modal>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title="Remove product?"
          message={`"${confirmDelete.name}" will be removed from inventory. Past bills are not affected.`}
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </>
  );

  return (
    <Shell overlay={overlay}>
      <PageHeader
        title="Inventory"
        subtitle={`${products.length} product${products.length === 1 ? '' : 's'} · stock value ${money(stockValue, sym)} · ${lowStockProducts.length} low on stock`}
        icon="📦"
        actions={
          <>
            <Btn label="⬇ Export CSV" variant="ghost" hero onPress={exportCsv} disabled={rows.length === 0} />
            <Btn label="+ Add product" variant="primary" onPress={() => setFormOpen(true)} />
          </>
        }
      />

      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU, category…" style={GROW} />
        <Select
          value={category}
          options={categoryOptions}
          onChange={setCategory}
          label="Filter category"
          auto
          minWidth={140}
        />
        <Select value={sort} options={SORTS} onChange={setSort} label="Sort products" auto minWidth={140} />
        <Checkbox checked={onlyLow} onChange={setOnlyLow} label="Low stock only" />
      </Toolbar>

      {products.length === 0 ? (
        <Card>
          <EmptyState
            icon="📦"
            title="No products yet"
            message="Add grocery items to manage inventory and use them in bills."
            action={<Btn label="+ Add product" variant="primary" onPress={() => setFormOpen(true)} />}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon="🔍" title="No matches" message="No products match your filters." />
        </Card>
      ) : (
        <TableCard>
          <Table
            headers={['Product', 'Category', 'Unit', 'Price', 'Cost', 'Stock', 'Value', 'Actions']}
            rows={tableRows}
            padV={12}
            padH={14}
            edgePad={20}
          />
        </TableCard>
      )}
    </Shell>
  );
}
