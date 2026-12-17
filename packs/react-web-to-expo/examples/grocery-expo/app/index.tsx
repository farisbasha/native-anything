// Port of src/pages/Dashboard.jsx (route `/`, routing.01). Not a registered state; ported for behaviour.
import { useMemo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../src/store';
import { Shell, go } from '../src/components/Shell';
import { PageHeader } from '../src/components/PageHeader';
import { BarChart, DarkBand, StatCard } from '../src/components/widgets';
import { Btn, Card, CardHead, Badge, StatusBadge, TextLink, BADGE_TEXT, statusLabel } from '../src/components/ui';
import { Table, TD, TD_STRONG, txt, type Row } from '../src/components/table';
import { money, num, formatDate, shortDay, todayISO, lastNDays } from '../src/utils/format';
import { R, font } from '../src/theme';

const LINK = font(13.5, 500);
const RANK_NAME = font(13.5, 500);
const RANK_META = font(12);
const RANK_VALUE = font(13.5, 600);

/** `.rank-list li`: flex, centred, gap 10, padding 10 0, a bottom border except on the last. */
function RankItem({ children, last, border }: { children: ReactNode; last: boolean; border: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: border }}>
      {children}
    </View>
  );
}

export default function Dashboard() {
  const { settings, customers, products, bills, lowStockProducts, theme: t } = useStore();
  const sym = settings.currencySymbol;
  const today = todayISO();

  const stats = useMemo(() => {
    const totalSales = bills.reduce((s, b) => s + num(b.total), 0);
    const todaySales = bills.filter((b) => b.date === today).reduce((s, b) => s + num(b.total), 0);
    const todayBills = bills.filter((b) => b.date === today).length;
    const outstanding = bills.reduce((s, b) => s + num(b.balance), 0);
    const avgBill = bills.length ? totalSales / bills.length : 0;
    return { totalSales, todaySales, todayBills, outstanding, avgBill };
  }, [bills, today]);

  const salesSeries = useMemo(() => {
    const days = lastNDays(14);
    const totals = new Map<string, number>(days.map((d) => [d, 0]));
    for (const b of bills) if (totals.has(b.date)) totals.set(b.date, (totals.get(b.date) ?? 0) + num(b.total));
    return days.map((d) => ({ label: shortDay(d), value: Math.round((totals.get(d) || 0) * 100) / 100 }));
  }, [bills]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const b of bills)
      for (const it of b.items || []) {
        const cur = map.get(it.name) || { name: it.name, qty: 0, revenue: 0 };
        cur.qty += num(it.qty);
        cur.revenue += num(it.qty) * num(it.price);
        map.set(it.name, cur);
      }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [bills]);

  const recentBills = useMemo(() => [...bills].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6), [bills]);

  const muted = { color: t.textMuted };
  const rows: Row[] = recentBills.map((b) => ({
    key: b.id,
    cells: [
      {
        node: (
          <Text accessibilityRole="link" onPress={() => go(`/bills/${b.id}`)} style={[LINK, { color: t.accent }]}>
            {b.invoiceNo}
          </Text>
        ),
        spec: txt(b.invoiceNo, LINK),
      },
      { node: <Text style={[TD, { color: t.text }]}>{b.customerName}</Text>, spec: txt(b.customerName) },
      { node: <Text style={[TD, muted]}>{formatDate(b.date)}</Text>, spec: txt(formatDate(b.date)) },
      { node: <Text style={[TD_STRONG, { color: t.text }]}>{money(b.total, sym)}</Text>, spec: txt(money(b.total, sym), TD_STRONG) },
      { node: <StatusBadge status={b.status} />, spec: { t: 'row', c: [txt(statusLabel(b.status), BADGE_TEXT, true)], gap: 0, pad: 20 } },
    ],
  }));

  const fmt = (v: number) => (v ? money(v, sym).replace(/\.00$/, '') : '');

  return (
    <Shell>
      <PageHeader
        title="Welcome back"
        subtitle={`${settings.shopName} · ${formatDate(today)}`}
        icon="🏠"
        actions={<Btn label="+ New Bill" variant="primary" link onPress={() => go('/billing')} />}
      />

      <DarkBand>
        <View style={{ rowGap: 12 }}>
          <StatCard icon="💰" label="Total sales" value={money(stats.totalSales, sym)} sub={`${bills.length} bills`} tone="teal" />
          <StatCard icon="📈" label="Today's sales" value={money(stats.todaySales, sym)} sub={`${stats.todayBills} bills today`} tone="green" />
          <StatCard icon="👥" label="Customers" value={String(customers.length)} sub="active records" tone="blue" onPress={() => go('/customers')} />
          <StatCard icon="📦" label="Products" value={String(products.length)} sub={`${lowStockProducts.length} low on stock`} tone="amber" onPress={() => go('/products')} />
          <StatCard icon="⏳" label="Outstanding dues" value={money(stats.outstanding, sym)} sub="unpaid balances" tone="rose" />
          <StatCard icon="🧾" label="Avg. bill value" value={money(stats.avgBill, sym)} sub="per invoice" tone="violet" />
        </View>

        <View style={{ rowGap: 18 }}>
          <View style={{ backgroundColor: 'rgba(255, 255, 255, 0.025)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: R.card, padding: 20 }}>
            <CardHead title="Sales · last 14 days" color="#ffffff" right={<Text style={[font(13.5), { color: '#8b949e' }]}>{sym}</Text>} />
            <BarChart data={salesSeries} height={190} color="#E5E5E5" textColor="#ffffff" valueFormat={fmt} />
          </View>

          {/* `.card-navy-glass`: only the linear layer of its background (the radial layer is dropped, logged) */}
          <LinearGradient
            colors={['rgba(16, 46, 74, 0.76)', 'rgba(5, 16, 23, 0.96)']}
            start={{ x: 0.46, y: 0 }}
            end={{ x: 0.54, y: 1 }}
            style={{ borderRadius: R.card, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)', padding: 20 }}
          >
            <CardHead title="Top products" color="#ffffff" right={<TextLink label="Reports →" onPress={() => go('/reports')} style={{ color: '#b7a2f0' }} />} />
            {topProducts.length === 0 ? (
              <Text style={[font(13.5), { color: '#8b949e' }]}>No sales yet.</Text>
            ) : (
              topProducts.map((p, i) => (
                <RankItem key={p.name} last={i === topProducts.length - 1} border="rgba(255, 255, 255, 0.1)">
                  <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: 'rgba(255, 255, 255, 0.12)', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={[font(11, 700), { color: '#ffffff' }]}>{String(i + 1)}</Text>
                  </View>
                  <Text style={[RANK_NAME, { color: '#ffffff', flex: 1 }]}>{p.name}</Text>
                  <Text style={[RANK_META, { color: '#8b949e' }]}>{`${p.qty} sold`}</Text>
                  <Text style={[RANK_VALUE, { color: '#ffffff', fontVariant: ['tabular-nums'] }]}>{money(p.revenue, sym)}</Text>
                </RankItem>
              ))
            )}
          </LinearGradient>
        </View>
      </DarkBand>

      <View style={{ rowGap: 18 }}>
        <Card>
          <CardHead title="Recent bills" right={<TextLink label="View all →" onPress={() => go('/bills')} />} />
          {recentBills.length === 0 ? (
            <Text style={[TD, muted]}>
              No bills yet.{' '}
              <Text accessibilityRole="link" onPress={() => go('/billing')} style={{ color: t.accent }}>
                Create your first bill
              </Text>
            </Text>
          ) : (
            <Table headers={['Invoice', 'Customer', 'Date', 'Total', 'Status']} rows={rows} padV={9} padH={12} />
          )}
        </Card>

        <Card>
          <CardHead title="⚠️ Low stock" right={<TextLink label="Inventory →" onPress={() => go('/products')} />} />
          {lowStockProducts.length === 0 ? (
            <Text style={[TD, muted]}>All products are well stocked. 🎉</Text>
          ) : (
            lowStockProducts.slice(0, 6).map((p, i, list) => (
              <RankItem key={p.id} last={i === list.length - 1} border={t.border}>
                <Text style={[RANK_NAME, { color: t.text, flex: 1 }]}>{p.name}</Text>
                <Text style={[RANK_META, muted]}>{`threshold ${p.lowStock ?? settings.lowStockThreshold}`}</Text>
                <Badge tone={num(p.stock) <= 0 ? 'rose' : 'amber'}>{`${p.stock} ${p.unit} left`}</Badge>
              </RankItem>
            ))
          )}
        </Card>
      </View>
    </Shell>
  );
}
