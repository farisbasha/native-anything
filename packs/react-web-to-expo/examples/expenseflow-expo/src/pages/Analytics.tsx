// Port of src/pages/Analytics.jsx. Styles: index.css 202-286, 354-366, 520-525, 745-802, 911-915, 1478-1691 (600, 700 and 900 px rules).
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  IndianRupee,
  Lightbulb,
  Minus,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { Shell } from '../components/Shell';
import { BarChartView, PieChartView } from '../components/Charts';
import { CardTop, PageHeading, PanelHeader, ProgressTrack, SummaryIcon, emptyMessage, panel, summaryCard, summaryH2, summaryP } from '../components/ui';
import { useStore, type Transaction } from '../lib/store';
import { monthYearIN, toLocaleIN } from '../lib/format';
import { C, font } from '../theme';

const COLORS = ['#315efb', '#16a36a', '#f59e0b', '#e35b4e', '#8b5cf6', '#06b6d4', '#ec4899', '#64748b'];

type Monthly = { month: string; monthKey: string; income: number; expenses: number };

function computeAnalytics(transactions: Transaction[]) {
  const monthlyData: Record<string, Monthly> = {};
  const categoryData: Record<string, number> = {};
  const expenseDates = new Set<string>();

  transactions.forEach((transaction) => {
    const amount = Number(transaction.amount) || 0;
    const date = new Date(`${transaction.date}T00:00:00`);
    if (Number.isNaN(date.getTime())) return;
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const month = monthYearIN(date.getFullYear(), date.getMonth());
    if (!monthlyData[monthKey]) monthlyData[monthKey] = { month, monthKey, income: 0, expenses: 0 };
    if (transaction.type === 'income') {
      monthlyData[monthKey].income += amount;
    } else if (transaction.type === 'expense') {
      monthlyData[monthKey].expenses += amount;
      const category = transaction.category || 'Uncategorized';
      categoryData[category] = (categoryData[category] || 0) + amount;
      expenseDates.add(transaction.date);
    }
  });

  const categories = Object.entries(categoryData)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  const monthly = Object.values(monthlyData).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  const totalIncome = transactions.filter((i) => i.type === 'income').reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const totalExpenses = transactions.filter((i) => i.type === 'expense').reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const monthlyExpenses = monthly.filter((i) => i.expenses > 0);
  const latestMonth = monthlyExpenses.length ? monthlyExpenses[monthlyExpenses.length - 1] : null;
  const previousMonth = monthlyExpenses.length > 1 ? monthlyExpenses[monthlyExpenses.length - 2] : null;

  let monthlyChange: { difference: number; percentage: number; direction: 'increase' | 'decrease' | 'unchanged'; latestMonth: string; previousMonth: string } | null = null;
  if (latestMonth && previousMonth) {
    const difference = latestMonth.expenses - previousMonth.expenses;
    const percentage = previousMonth.expenses > 0 ? (difference / previousMonth.expenses) * 100 : 100;
    monthlyChange = {
      difference,
      percentage,
      direction: difference > 0 ? 'increase' : difference < 0 ? 'decrease' : 'unchanged',
      latestMonth: latestMonth.month,
      previousMonth: previousMonth.month,
    };
  }
  const averageDailySpending = expenseDates.size > 0 ? totalExpenses / expenseDates.size : 0;
  return {
    monthly,
    categories,
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    monthlyChange,
    averageDailySpending,
    expenseDays: expenseDates.size,
    topCategory: categories[0] || null,
    topCategories: categories.slice(0, 5),
  };
}

const formatCurrency = (value: number) => `₹${toLocaleIN(Number(value), { maximumFractionDigits: 2 })}`;
const formatPercentage = (value: number) => `${Math.abs(value).toFixed(1)}%`;

/** .financial-insight (1621-1667): icon colours per type (1630-1650). */
const INSIGHT = {
  neutral: { fg: C.brand, bg: '#edf1ff' },
  warning: { fg: '#c24135', bg: '#fff0ee' },
  positive: { fg: '#168653', bg: '#e9f9f0' },
};

export default function Analytics() {
  const { transactions } = useStore();
  const analytics = useMemo(() => computeAnalytics(transactions), [transactions]);

  const insights: { title: string; description: string; icon: LucideIcon; type: keyof typeof INSIGHT }[] = [];
  if (analytics.totalExpenses === 0) {
    insights.push({ title: 'No spending data yet', description: 'Add expense transactions to start receiving personalized spending insights.', icon: Lightbulb, type: 'neutral' });
  } else {
    if (analytics.topCategory) {
      const percentage = (analytics.topCategory.value / analytics.totalExpenses) * 100;
      insights.push({ title: 'Your biggest spending category', description: `${analytics.topCategory.name} accounts for ${percentage.toFixed(1)}% of your total expenses.`, icon: Target, type: 'neutral' });
    }
    const change = analytics.monthlyChange;
    if (change) {
      if (change.direction === 'increase') {
        insights.push({ title: 'Expenses increased', description: `Your expenses increased by ${formatCurrency(change.difference)} (${formatPercentage(change.percentage)}) compared with ${change.previousMonth}.`, icon: TrendingUp, type: 'warning' });
      } else if (change.direction === 'decrease') {
        insights.push({ title: 'Expenses decreased', description: `Your expenses decreased by ${formatCurrency(change.difference)} (${formatPercentage(change.percentage)}) compared with ${change.previousMonth}.`, icon: TrendingDown, type: 'positive' });
      } else {
        insights.push({ title: 'Spending remained stable', description: `Your expenses remained unchanged compared with ${change.previousMonth}.`, icon: Minus, type: 'neutral' });
      }
    } else {
      insights.push({ title: 'More history needed', description: 'Record expenses across another month to see your month-over-month spending trend.', icon: CalendarDays, type: 'neutral' });
    }
    if (analytics.averageDailySpending > 0) {
      insights.push({ title: 'Average daily spending', description: `You spend an average of ${formatCurrency(analytics.averageDailySpending)} on days when you record expenses.`, icon: IndianRupee, type: 'neutral' });
    }
  }

  const monthlyChange = analytics.monthlyChange;
  const ChangeIcon = monthlyChange?.direction === 'increase' ? ArrowUpRight : monthlyChange?.direction === 'decrease' ? ArrowDownRight : Minus;
  const TrendIcon = monthlyChange?.direction === 'increase' ? TrendingUp : monthlyChange?.direction === 'decrease' ? TrendingDown : Minus;
  const TREND = { increase: { fg: '#c24135', bg: '#fff0ee' }, decrease: { fg: '#168653', bg: '#e9f9f0' }, unchanged: { fg: '#64748b', bg: '#f1f5f9' } };

  return (
    <Shell>
      <PageHeading title="Analytics" text="Understand your financial habits and spending patterns." />

      <View style={{ gap: 19, marginBottom: 25 }}>
        <Stat label="Total Income" icon={TrendingUp} tone="green" value={formatCurrency(analytics.totalIncome)} text="Income from all transactions" />
        <Stat label="Total Expenses" icon={TrendingDown} tone="red" value={formatCurrency(analytics.totalExpenses)} text="Expenses from all transactions" />
        <Stat label="Net Balance" icon={Wallet} tone="blue" value={formatCurrency(analytics.balance)} text="Income minus expenses" />
      </View>

      {/* .analytics-grid (749-754, one column at 900 px): gap 20, margin-bottom 20 */}
      <View style={{ gap: 20, marginBottom: 20 }}>
        <View style={[panel, { minWidth: 0 }]}>
          {/* the header's margin-bottom 23 and .chart-container's margin-top 15 (760-764) collapse to 23 */}
          <PanelHeader title="Monthly Income vs Expenses" text="Compare your income and spending." icon={<ChartNoAxesCombined size={20} color={C.brand} />} />
          {analytics.monthly.length === 0 ? <Text style={emptyMessage}>No transaction data available.</Text> : <BarChartView data={analytics.monthly} height={300} />}
        </View>
        <View style={[panel, { minWidth: 0 }]}>
          <PanelHeader title="Expense Breakdown" text="Where your money goes." />
          {analytics.categories.length === 0 ? <Text style={emptyMessage}>No expense data available.</Text> : <PieChartView data={analytics.categories} colors={COLORS} height={300} />}
        </View>
      </View>

      {/* .category-panel (766-768): margin-bottom 20 */}
      <View style={[panel, { marginBottom: 20 }]}>
        <PanelHeader title="Category-wise Spending" text="Your expenses grouped by category." />
        {analytics.categories.length === 0 ? (
          <Text style={emptyMessage}>No expenses recorded yet.</Text>
        ) : (
          // .category-list as it computes: the later rule (911-915) gives gap 10; .category-row (776-780): a column, gap 9
          <View style={{ gap: 10 }}>
            {analytics.categories.map((category) => {
              const percentage = analytics.totalExpenses > 0 ? (category.value / analytics.totalExpenses) * 100 : 0;
              return (
                <View key={category.name} style={{ gap: 9 }}>
                  {/* .category-row-info (782-791): a row, space-between, gap 10, 13px; span 600 */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                    <Text style={font(13, 700)}>{category.name}</Text>
                    <Text style={font(13, 600)}>{formatCurrency(category.value)}</Text>
                  </View>
                  <ProgressTrack pct={percentage} />
                  {/* .category-row small (793-796) */}
                  <Text style={font(11, 400, C.muted)}>{percentage.toFixed(1)}% of expenses</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* .insights-panel (1480-1484): margin-bottom 20 */}
      <View style={[panel, { marginBottom: 20 }]}>
        <PanelHeader title="Transaction Insights" text="Understand your recent spending behavior." icon={<Lightbulb size={21} color="#f59e0b" />} />
        {/* .insights-grid (1486-1490, one column at 600 px): gap 16 */}
        <View style={{ gap: 16 }}>
          <InsightCard icon={CalendarDays} tone={{ fg: C.brand, bg: '#edf1ff' }} label="Average Daily Spending" value={formatCurrency(analytics.averageDailySpending)}>
            Across {analytics.expenseDays} day{analytics.expenseDays === 1 ? '' : 's'} with expenses
          </InsightCard>
          <InsightCard icon={Target} tone={{ fg: '#d97706', bg: '#fff5e5' }} label="Highest Spending Category" value={analytics.topCategory?.name || 'No data'}>
            {analytics.topCategory ? formatCurrency(analytics.topCategory.value) : 'No expenses recorded'}
          </InsightCard>
          <InsightCard icon={ChangeIcon} tone={{ fg: C.green, bg: '#e9f9f0' }} label="Monthly Expense Change" value={monthlyChange ? formatPercentage(monthlyChange.percentage) : 'Not available'}>
            {monthlyChange
              ? monthlyChange.direction === 'increase'
                ? 'Increase from previous month'
                : monthlyChange.direction === 'decrease'
                  ? 'Decrease from previous month'
                  : 'No change from previous month'
              : 'Record expenses in two months'}
          </InsightCard>
        </View>
        {monthlyChange ? (
          // .monthly-trend (1543-1566, 1684-1687): a row at the top, gap 10, margin-top 18, padding 13px 15px, radius 9, 13px, line-height 1.5
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 18, paddingVertical: 13, paddingHorizontal: 15, borderRadius: 9, backgroundColor: TREND[monthlyChange.direction].bg }}>
            <TrendIcon size={19} color={TREND[monthlyChange.direction].fg} />
            <Text style={[font(13, 400, TREND[monthlyChange.direction].fg, { lineHeight: 13 * 1.5 }), { flexShrink: 1 }]}>
              Expenses{' '}
              {monthlyChange.direction === 'unchanged' ? 'remained unchanged' : `${monthlyChange.direction}d by ${formatCurrency(Math.abs(monthlyChange.difference))}`} compared with{' '}
              {monthlyChange.previousMonth}.
            </Text>
          </View>
        ) : null}
      </View>

      {/* .top-categories-panel (1480-1484): margin-bottom 20 */}
      <View style={[panel, { marginBottom: 20 }]}>
        <PanelHeader title="Top Spending Categories" text="Your five largest expense categories." icon={<Target size={20} color={C.brand} />} />
        {analytics.topCategories.length === 0 ? (
          <Text style={emptyMessage}>No category spending data available.</Text>
        ) : (
          // .top-category-list (1568-1572): gap 20; .top-category-row (1574-1578): gap 9
          <View style={{ gap: 20 }}>
            {analytics.topCategories.map((category, index) => {
              const percentage = analytics.totalExpenses > 0 ? (category.value / analytics.totalExpenses) * 100 : 0;
              return (
                <View key={category.name} style={{ gap: 9 }}>
                  {/* .top-category-heading (1580-1590): a row, centred, space-between, gap 10, 13px */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    {/* .top-category-name: a row, centred, gap 10; .category-rank (1596-1608): 25 x 25, radius 7, #315efb on #edf1ff, 12px 700 */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0, flexShrink: 1 }}>
                      <View style={{ width: 25, height: 25, borderRadius: 7, backgroundColor: '#edf1ff', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Text style={font(12, 700, C.brand)}>{index + 1}</Text>
                      </View>
                      <Text style={font(13, 700)}>{category.name}</Text>
                    </View>
                    <Text style={font(13, 700)}>{formatCurrency(category.value)}</Text>
                  </View>
                  <ProgressTrack pct={percentage} />
                  {/* .top-category-row small (1610-1613) */}
                  <Text style={font(11, 400, C.muted)}>{percentage.toFixed(1)}% of total expenses</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* .financial-insights-panel (1480-1484): margin-bottom 20 */}
      <View style={[panel, { marginBottom: 20 }]}>
        <PanelHeader title="Financial Observations" text="Automatically generated insights from your transactions." icon={<Lightbulb size={20} color="#f59e0b" />} />
        {/* .financial-insights-list (1615-1619): gap 14 */}
        <View style={{ gap: 14 }}>
          {insights.map((insight, index) => {
            const Icon = insight.icon;
            const tone = INSIGHT[insight.type];
            return (
              // .financial-insight (1621-1628, padding 12 at 600 px): a row at the top, gap 13, 1px #e5e7eb, radius 10
              <View key={`${insight.title}-${index}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 13, padding: 12, borderWidth: 1, borderColor: C.summaryBorder, borderRadius: 10 }}>
                {/* .financial-insight-icon (1630-1640): 36 x 36, radius 9 */}
                <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={19} color={tone.fg} />
                </View>
                <View style={{ minWidth: 0, flexShrink: 1 }}>
                  {/* strong (1656-1660): block, margin-bottom 5, 13px; p (1662-1667): #64748b 12px, line-height 1.6 */}
                  <Text style={[font(13, 700), { marginBottom: 5 }]}>{insight.title}</Text>
                  <Text style={font(12, 400, C.secondary, { lineHeight: 12 * 1.6 })}>{insight.description}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
      {/* a11y.06: recharts leaves its off-screen text-measuring span in the page; the web tree lists its text "0" as visually hidden.
          A label that names no control: a plain accessible View with that label, drawing nothing. */}
      <View accessible accessibilityLabel="0" style={{ position: 'absolute', width: 1, height: 1, left: 0, top: 0 }} />
    </Shell>
  );
}

function Stat({ label, icon, tone, value, text }: { label: string; icon: LucideIcon; tone: 'blue' | 'green' | 'red'; value: string; text: string }) {
  return (
    <View style={summaryCard}>
      <CardTop label={label}>
        <SummaryIcon icon={icon} tone={tone} />
      </CardTop>
      <Text style={summaryH2}>{value}</Text>
      <Text style={summaryP}>{text}</Text>
    </View>
  );
}

/** .insight-card (1492-1541, padding 16 at 600 px): 1px #e5e7eb, radius 12; icon 38 x 38, margin-bottom 14, radius 10; span 13px; h3 22px. */
function InsightCard({ icon: Icon, tone, label, value, children }: { icon: LucideIcon; tone: { fg: string; bg: string }; label: string; value: string; children: React.ReactNode }) {
  return (
    <View style={{ minWidth: 0, padding: 16, borderWidth: 1, borderColor: C.summaryBorder, borderRadius: 12, backgroundColor: C.white }}>
      <View style={{ width: 38, height: 38, marginBottom: 14, borderRadius: 10, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={tone.fg} />
      </View>
      <Text style={font(13, 400, C.secondary)}>{label}</Text>
      <Text accessibilityRole="header" style={[font(22, 700), { marginTop: 10, marginBottom: 6 }]}>{value}</Text>
      <Text style={font(12, 400, C.muted)}>{children}</Text>
    </View>
  );
}
