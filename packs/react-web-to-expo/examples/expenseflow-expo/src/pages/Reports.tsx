// Port of src/pages/Reports.jsx. Styles: index.css 1189-1411 (the 700 px and 1100 px rules apply), 202-259, 277-286, 354-366, 1146-1171.
import { useMemo, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { ArrowUpRight, Award, CalendarDays, Download, PiggyBank, TrendingDown, TrendingUp, Wallet, type LucideIcon } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import { CardTop, DateField, ExportButton, PageHeading, PanelHeader, ProgressTrack, SummaryIcon, Table, emptyMessage, panel, summaryCard, summaryH2, summaryP } from '../components/ui';
import { useStore } from '../lib/store';
import { calculateFinancialReport, filterTransactionsByDate, formatReportCurrency } from '../utils/reportUtils';
import { C, font, normalLine } from '../theme';

/** `.report-date-fields input` (1241-1250) with `font: inherit` from the label (600): 13px, padding 11px 12px, 1px #e9edf4, radius 8, #172033. */
const dateLook = { fontSize: 13, weight: 600 as const, color: C.text, padV: 11, padH: 12, border: C.sidebarBorder, radius: 8 };

export default function Reports() {
  const { transactions } = useStore();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredTransactions = useMemo(() => filterTransactionsByDate(transactions, startDate, endDate), [transactions, startDate, endDate]);
  const report = useMemo(() => calculateFinancialReport(filteredTransactions), [filteredTransactions]);

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
  };

  // the CSV of handleExport goes to the share sheet (a phone has no download link in this port)
  const handleExport = () => {
    const rows = report.monthly.map((item) => [item.month, item.income, item.expenses, item.balance]);
    const csv = [['Month', 'Income', 'Expenses', 'Balance'].join(','), ...rows.map((row) => row.join(','))].join('\n');
    Share.share({ title: 'expenseflow-financial-report.csv', message: csv }).catch(() => undefined);
  };

  const formatPercentage = (value: number) => `${value.toFixed(1)}%`;

  // .report-monthly-panel th (1353-1359): padding 14px 12px, #929bad 12px 600; td (1361-1377): padding 16px 12px, #344054 12px
  const th = (t: string) => <Text style={font(12, 600, C.muted)}>{t}</Text>;
  const td = (t: string, color: string = C.dark2, weight: 400 | 600 = 400) => <Text style={font(12, weight, color)}>{t}</Text>;

  return (
    <Shell>
      {/* .reports-page .transactions-heading (1407-1410): a column with the items at the start */}
      <PageHeading title="Financial Reports" text="Review your financial performance and spending habits." align="flex-start">
        <ExportButton label="Export Report" icon={Download} iconSize={18} onPress={handleExport} disabled={report.monthly.length === 0} />
      </PageHeading>

      {/* .report-filter (1193-1195) at 700 px (1395-1397): .panel with padding 17, margin-bottom 25 */}
      <View style={[panel, { padding: 17, marginBottom: 25 }]}>
        {/* .report-filter-heading (1197-1203, 1403-1405): a row, space-between, gap 12, margin-bottom 20, items at the top */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 20 }}>
          {/* .report-filter-heading > div (1205-1215): a row, centred, gap 10, #315efb; h3 15px #172033 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
            <CalendarDays size={20} color={C.brand} />
            <Text accessibilityRole="header" style={font(15, 700)}>Report Period</Text>
          </View>
          {/* .report-reset-button (1217-1224): no border, transparent, #315efb, 12px 600 */}
          <Pressable accessibilityRole="button" accessibilityLabel="Clear dates" onPress={handleReset}>
            <Text style={font(12, 600, C.brand)}>Clear dates</Text>
          </Pressable>
        </View>
        {/* .report-date-fields (1226-1230, one column at 700 px): gap 18; label (1232-1239): a column, gap 8, #657087 12px 600 */}
        <View style={{ gap: 18 }}>
          <View style={{ gap: 8 }}>
            <Text style={font(12, 600, C.iconBtn)}>Start Date</Text>
            <DateField look={dateLook} label="Start Date" value={startDate} onChange={setStartDate} />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={font(12, 600, C.iconBtn)}>End Date</Text>
            <DateField look={dateLook} label="End Date" value={endDate} onChange={setEndDate} />
          </View>
        </View>
        {/* .report-filter-note (1257-1261): margin-top 14, #929bad, 12px */}
        <Text style={[font(12, 400, C.muted), { marginTop: 14 }]}>Showing {report.transactionCount} matching transactions.</Text>
      </View>

      {/* .reports-page .summary-grid: one column at 700 px (1391-1393); gap 19, margin-bottom 25 (202-207) */}
      <View style={{ gap: 19, marginBottom: 25 }}>
        <Stat label="Total Income" icon={TrendingUp} tone="green" value={formatReportCurrency(report.totalIncome)} text="Income in selected period" />
        <Stat label="Total Expenses" icon={TrendingDown} tone="red" value={formatReportCurrency(report.totalExpenses)} text="Spending in selected period" />
        <Stat label="Net Balance" icon={Wallet} tone="blue" value={formatReportCurrency(report.balance)} text="Income minus expenses" />
        <Stat label="Savings Rate" icon={PiggyBank} tone="green" value={formatPercentage(report.savingsRate)} text="Percentage of income remaining" />
      </View>

      {/* .report-insights (1267-1272, one column at 700 px): gap 20, margin-bottom 25 */}
      <View style={{ gap: 20, marginBottom: 25 }}>
        <Insight icon={Award} title="Highest Spending Category" name={report.highestSpendingCategory?.name || 'No data'} amount={formatReportCurrency(report.highestSpendingCategory?.amount || 0)} />
        <Insight icon={ArrowUpRight} title="Lowest Spending Category" name={report.lowestSpendingCategory?.name || 'No data'} amount={formatReportCurrency(report.lowestSpendingCategory?.amount || 0)} />
      </View>

      {/* .report-category-panel (1308-1311): margin-bottom 25 */}
      <View style={[panel, { marginBottom: 25 }]}>
        <PanelHeader title="Category Spending Analysis" text="Understand how your expenses are distributed." />
        {report.categories.length === 0 ? (
          <Text style={emptyMessage}>No expense data available for this period.</Text>
        ) : (
          // .report-category-list (1313-1317): a column, gap 22; .report-category-row (1319-1323): a column, gap 9
          <View style={{ gap: 22 }}>
            {report.categories.map((category) => {
              const percentage = report.totalExpenses > 0 ? (Number(category.amount) / report.totalExpenses) * 100 : 0;
              return (
                <View key={category.name} style={{ gap: 9 }}>
                  {/* .report-category-info (1325-1335): a row, space-between, gap 12, #344054 13px; span 600 */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <Text style={font(13, 700, C.dark2)}>{category.name}</Text>
                    <Text style={font(13, 600, C.dark2)}>{formatReportCurrency(Number(category.amount))}</Text>
                  </View>
                  <ProgressTrack pct={percentage} />
                  {/* .report-category-row small (1337-1340) */}
                  <Text style={font(11, 400, C.muted)}>{formatPercentage(percentage)} of expenses</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* .report-monthly-panel (1308-1311, 1399-1401): margin-bottom 25, padding 15 */}
      <View style={[panel, { padding: 15, marginBottom: 25 }]}>
        <PanelHeader title="Monthly Financial Summary" text="Income, expenses and balance for each month." />
        {report.monthly.length === 0 ? (
          <Text style={emptyMessage}>No monthly data available for this period.</Text>
        ) : (
          <Table
            padH={12}
            headBorder={C.cardBorder}
            rowBorder={C.rowBorder}
            headerHeight={normalLine(12) + 28 + 1}
            rowHeight={normalLine(12) + 32 + 1}
            columns={[
              { key: 'month', header: th('Month'), cells: report.monthly.map((m) => td(m.month)) },
              { key: 'income', header: th('Income'), cells: report.monthly.map((m) => td(formatReportCurrency(m.income), C.green, 600)) },
              { key: 'expenses', header: th('Expenses'), cells: report.monthly.map((m) => td(formatReportCurrency(m.expenses), C.red, 600)) },
              { key: 'balance', header: th('Balance'), cells: report.monthly.map((m) => td(formatReportCurrency(m.balance))) },
            ]}
          />
        )}
      </View>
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

/** `.report-insight-card` (1274-1306): .panel as a row, centred, gap 16; icon 45 x 45, radius 11, #eef2ff / #315efb; p, h3, strong. */
function Insight({ icon: Icon, title, name, amount }: { icon: LucideIcon; title: string; name: string; amount: string }) {
  return (
    <View style={[panel, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
      <View style={{ width: 45, height: 45, borderRadius: 11, backgroundColor: C.activeBg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={21} color={C.brand} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={[font(12, 400, C.muted), { marginBottom: 7 }]}>{title}</Text>
        <Text accessibilityRole="header" style={[font(16, 700), { marginBottom: 5 }]}>{name}</Text>
        <Text style={font(14, 700, C.brand)}>{amount}</Text>
      </View>
    </View>
  );
}
