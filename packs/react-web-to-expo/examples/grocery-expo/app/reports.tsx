// Port of src/pages/Reports.jsx (route `/reports`, routing.01).
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useStore } from '../src/store';
import { Shell } from '../src/components/Shell';
import { PageHeader } from '../src/components/PageHeader';
import { BarChart, DarkBand, StatCard } from '../src/components/widgets';
import { Btn, Card, CardHead, Select } from '../src/components/ui';
import { Table, TD, TD_STRONG, SMALL, txt, type Row } from '../src/components/table';
import { useMeasure, keyOf } from '../src/components/measure';
import { money, num, shortDay, lastNDays, isoDate } from '../src/utils/format';
import { downloadCsv } from '../src/utils/csv';
import { BASE, R, font } from '../src/theme';

const RANGES = [
  { value: '7', label: 'Last 7 days' },
  { value: '14', label: 'Last 14 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];
const EXPORT = '⬇ Export';
const EXPORT_TEXT = font(BASE, 500, 'normal');

/** The Sunday that starts the week of an ISO day (the original's `setDate(getDate() - getDay())`, in UTC: determinism.07). */
function weekStart(iso: string): string | null {
  const dt = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return null;
  dt.setUTCDate(dt.getUTCDate() - dt.getUTCDay());
  return isoDate(dt);
}

export default function Reports() {
  const { bills, settings, theme: t } = useStore();
  const sym = settings.currencySymbol;
  const [range, setRange] = useState('30');

  // `select { width: 100% }` in `.page-actions` (a shrink-to-fit flex row): the row's max-content is the select's own width
  // + gap 10 + the Export button, and the select then fills that, so the button wraps below it (stack.01; no pack rule for
  // percentage widths in shrink-to-fit rows, logged).
  const exportItems = useMemo(() => [{ text: EXPORT, style: EXPORT_TEXT }], []);
  const { widths, node: measureNode, ready } = useMeasure(exportItems);
  const exportW = ready ? Math.ceil(widths.get(keyOf(exportItems[0])) ?? 0) + 15 * 2 + 2 : 0;

  const filtered = useMemo(() => {
    if (range === 'all') return bills;
    const cutoff = lastNDays(Number(range))[0];
    return bills.filter((b) => (b.date || '') >= cutoff);
  }, [bills, range]);

  const summary = useMemo(() => {
    const total = filtered.reduce((s, b) => s + num(b.total), 0);
    const tax = filtered.reduce((s, b) => s + num(b.taxAmount), 0);
    const discount = filtered.reduce((s, b) => s + num(b.discountAmount), 0);
    const paid = filtered.reduce((s, b) => s + num(b.amountPaid), 0);
    const balance = filtered.reduce((s, b) => s + num(b.balance), 0);
    const count = filtered.length;
    return { total, tax, discount, paid, balance, count, avg: count ? total / count : 0 };
  }, [filtered]);

  const series = useMemo(() => {
    const days = range === 'all' ? [...new Set(bills.map((b) => b.date))].sort() : lastNDays(Number(range));
    const weekly = days.length > 40;
    let keys = days;
    if (weekly) {
      const weeks = new Set<string>();
      for (const d of days) {
        const w = weekStart(d);
        if (w) weeks.add(w);
      }
      keys = [...weeks].sort();
    }
    const totals = new Map<string, number>(keys.map((k) => [k, 0]));
    for (const b of filtered) {
      const key = weekly ? weekStart(b.date || '') : b.date;
      if (key && totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + num(b.total));
    }
    return keys.map((k) => ({ label: shortDay(k), value: Math.round((totals.get(k) || 0) * 100) / 100 }));
  }, [bills, filtered, range]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const b of filtered)
      for (const it of b.items || []) {
        const cur = map.get(it.name) || { name: it.name, qty: 0, revenue: 0 };
        cur.qty += num(it.qty);
        cur.revenue += num(it.qty) * num(it.price);
        map.set(it.name, cur);
      }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [filtered]);

  const topCustomers = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const b of filtered) {
      const cur = map.get(b.customerName) || { name: b.customerName, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += num(b.total);
      map.set(b.customerName, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [filtered]);

  const byPayment = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of filtered) map.set(b.paymentMethod || 'Other', (map.get(b.paymentMethod || 'Other') || 0) + num(b.total));
    return [...map.entries()].map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [filtered]);

  const exportSummary = () => {
    const headers = ['Metric', 'Value'];
    const rows = [
      ['Range', RANGES.find((r) => r.value === range)?.label || range],
      ['Bills', summary.count],
      ['Total sales', summary.total.toFixed(2)],
      ['Average bill', summary.avg.toFixed(2)],
      ['Tax collected', summary.tax.toFixed(2)],
      ['Discount given', summary.discount.toFixed(2)],
      ['Amount paid', summary.paid.toFixed(2)],
      ['Outstanding', summary.balance.toFixed(2)],
    ];
    downloadCsv(`sales-report-${new Date().toISOString().slice(0, 10)}`, headers, rows);
  };

  const fmt = (v: number) => (v ? money(v, sym).replace(/\.00$/, '') : '');
  const muted = { color: t.textMuted };
  const productRows: Row[] = topProducts.slice(0, 10).map((p) => {
    const q = String(Math.round(p.qty * 100) / 100);
    return {
      key: p.name,
      cells: [
        { node: <Text style={[TD, { color: t.text }]}>{p.name}</Text>, spec: txt(p.name) },
        { node: <Text style={[TD, muted]}>{q}</Text>, spec: txt(q) },
        { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(p.revenue, sym)}</Text>, spec: txt(money(p.revenue, sym), TD_STRONG) },
      ],
    };
  });
  const customerRows: Row[] = topCustomers.slice(0, 10).map((c) => ({
    key: c.name,
    cells: [
      { node: <Text style={[TD, { color: t.text }]}>{c.name}</Text>, spec: txt(c.name) },
      { node: <Text style={[TD, muted]}>{String(c.count)}</Text>, spec: txt(String(c.count)) },
      { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(c.revenue, sym)}</Text>, spec: txt(money(c.revenue, sym), TD_STRONG) },
    ],
  }));
  const byText = (s: string) => <Text style={[SMALL, muted]}>{s}</Text>;
  const none = <Text style={[TD, muted]}>No sales in range.</Text>;

  return (
    <Shell>
      <PageHeader
        title="Reports"
        subtitle="Sales insights, top products & customers"
        icon="📊"
        actions={
          <>
            {measureNode}
            {ready ? <Select value={range} options={RANGES} onChange={setRange} label="Date range" auto extra={10 + exportW} /> : null}
            <Btn label={EXPORT} variant="ghost" hero onPress={exportSummary} />
          </>
        }
      />

      <DarkBand>
        {/* `.orbid-dark-band .stat-grid`: one column at <= 720 px, gap 12 */}
        <View style={{ rowGap: 12 }}>
          <StatCard icon="💰" label="Total sales" value={money(summary.total, sym)} sub={`${summary.count} bills`} tone="teal" />
          <StatCard icon="🧾" label="Avg. bill" value={money(summary.avg, sym)} tone="violet" />
          <StatCard icon="🧮" label="Tax collected" value={money(summary.tax, sym)} tone="blue" />
          <StatCard icon="🏷️" label="Discounts given" value={money(summary.discount, sym)} tone="amber" />
          <StatCard icon="✅" label="Collected" value={money(summary.paid, sym)} tone="green" />
          <StatCard icon="⏳" label="Outstanding" value={money(summary.balance, sym)} tone="rose" />
        </View>

        {/* `.card.card-orbid-chart` */}
        <View style={{ backgroundColor: 'rgba(255, 255, 255, 0.025)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: R.card, padding: 20 }}>
          <CardHead title="Sales over time" color="#ffffff" />
          <BarChart data={series} height={220} color="#E5E5E5" textColor="#ffffff" valueFormat={fmt} />
        </View>
      </DarkBand>

      {/* `.grid-2`: one column at <= 860 px, gap 18 */}
      <View style={{ rowGap: 18 }}>
        <Card>
          <CardHead title="Top products" right={byText('by revenue')} />
          {topProducts.length === 0 ? none : <Table headers={['Product', 'Qty', 'Revenue']} rows={productRows} padV={9} padH={12} />}
        </Card>
        <Card>
          <CardHead title="Top customers" right={byText('by spend')} />
          {topCustomers.length === 0 ? none : <Table headers={['Customer', 'Bills', 'Spent']} rows={customerRows} padV={9} padH={12} />}
        </Card>
      </View>

      <Card>
        <CardHead title="Payment methods" />
        <BarChart data={byPayment} height={180} color={t.accent} textColor={t.text} valueFormat={fmt} />
      </Card>
    </Shell>
  );
}
