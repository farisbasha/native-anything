// Port of src/pages/Dashboard.jsx. Styles: index.css 137-372 with the 1000 px (374-391) and 700 px (393-428) rules.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ArrowDownRight, ArrowUpRight, Bell, Search, Wallet } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import { CardTop, PanelHeader, ProgressTrack, SummaryIcon, panel, summaryCard, summaryH2, summaryP } from '../components/ui';
import { useStore } from '../lib/store';
import { toLocaleIN } from '../lib/format';
import { C, descent, font, normalLine } from '../theme';

export default function Dashboard() {
  const { transactions, budgets } = useStore();
  const [query, setQuery] = useState('');

  const totalIncome = transactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = transactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
  const balance = totalIncome - totalExpenses;
  const totalBudget = budgets.reduce((sum, budget) => sum + Number(budget.limit), 0);
  const remainingBudget = totalBudget - totalExpenses;
  const budgetPercentage = totalBudget > 0 ? Math.min((totalExpenses / totalBudget) * 100, 100) : 0;

  const recent = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6);

  return (
    <Shell>
      {/* .topbar (137-143) at 1000 px (383-386): a column, items at the start, gap 20, margin-bottom 32 */}
      <View style={{ alignItems: 'flex-start', gap: 20, marginBottom: 32 }}>
        <View>
          {/* .topbar h1 (145-148): 27px, letter-spacing -0.8px, UA bold */}
          <Text accessibilityRole="header" style={font(27, 700, C.text, { letterSpacing: -0.8 })}>Dashboard</Text>
          <Text style={[font(13, 400, C.muted), { marginTop: 7 }]}>Welcome back! Here's your financial overview.</Text>
        </View>
        {/* .topbar-actions (157-161; wrap 388-390; width 100% 425-427): a row, centred, gap 12 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, alignSelf: 'stretch' }}>
          {/* .search-box (163-172): a row, centred, gap 9, white, 1px #e9edf4, radius 9, padding 11px 13px, #929bad */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: C.white, borderWidth: 1, borderColor: C.sidebarBorder, borderRadius: 9, paddingVertical: 11, paddingHorizontal: 13 }}>
            <Search size={18} color={C.muted} />
            {/* .search-box input (174-179): 115 wide, no border, 12px; form.07 placeholder colour */}
            <TextInput
              accessibilityLabel="Search..."
              placeholder="Search..."
              placeholderTextColor={C.placeholder}
              value={query}
              onChangeText={setQuery}
              style={{ ...font(12, 400, C.fieldText), lineHeight: undefined, width: 115, height: normalLine(12), padding: 0 }}
            />
          </View>
          {/* .icon-button (181-187): white, 1px #e9edf4, radius 9, padding 11, #657087; the 19 px icon sits on the baseline of a
              16 px line (font: inherit), so the line is the icon plus the font's descent */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() => undefined}
            style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.sidebarBorder, borderRadius: 9, padding: 11 }}
          >
            <View style={{ paddingBottom: descent(16) }}>
              <Bell size={19} color={C.iconBtn} />
            </View>
          </Pressable>
        </View>
      </View>

      {/* .summary-grid (202-207, one column at 700 px 416-419): gap 19, margin-bottom 25 */}
      <View style={{ gap: 19, marginBottom: 25 }}>
        <View style={summaryCard}>
          <CardTop label="Total Balance">
            <SummaryIcon icon={Wallet} tone="blue" size={21} />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(balance)}</Text>
          <Text style={summaryP}>Your available balance</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Income">
            <SummaryIcon icon={ArrowDownRight} tone="green" size={21} />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalIncome)}</Text>
          {/* .positive (261-264) */}
          <Text style={[summaryP, { color: C.green }]}>Money received</Text>
        </View>
        <View style={summaryCard}>
          <CardTop label="Total Expenses">
            <SummaryIcon icon={ArrowUpRight} tone="red" size={21} />
          </CardTop>
          <Text style={summaryH2}>₹{toLocaleIN(totalExpenses)}</Text>
          {/* .negative (266-269) */}
          <Text style={[summaryP, { color: C.red }]}>Money spent</Text>
        </View>
      </View>

      {/* .content-grid (271-275, one column at 700 px): gap 20 */}
      <View style={{ gap: 20 }}>
        <View style={panel}>
          <PanelHeader title="Recent Transactions" text="Your latest financial activities" />
          {/* .transaction-list (296-299) */}
          <View>
            {recent.map((item) => {
              const income = item.type === 'income';
              const color = income ? C.green : C.red;
              return (
                // .transaction-item (301-307): a row, centred, gap 12, padding 15px 0, border-top 1px #f0f2f6
                <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, borderTopWidth: 1, borderTopColor: C.rowBorder }}>
                  {/* .transaction-icon (309-316): 38 x 38, #f5f7fb, radius 10; lucide's default size 24 */}
                  <View style={{ width: 38, height: 38, backgroundColor: C.iconTile, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
                    {income ? <ArrowDownRight size={24} color={color} /> : <ArrowUpRight size={24} color={color} />}
                  </View>
                  {/* .transaction-details (318-332): flex 1; strong 12px block; small #9aa3b4 10px, margin-top 5 */}
                  <View style={{ flex: 1 }}>
                    <Text style={font(12, 700)}>{item.title}</Text>
                    <Text style={[font(10, 400, C.muted2), { marginTop: 5 }]}>
                      {item.category} · {item.date}
                    </Text>
                  </View>
                  {/* .transaction-item > strong (334-336): 12px; .income-color / .expense-color */}
                  <Text style={font(12, 700, color)}>
                    {income ? '+' : '-'}₹{toLocaleIN(item.amount)}
                  </Text>
                </View>
              );
            })}
            {transactions.length === 0 ? (
              <Text style={{ ...font(13, 400, C.muted), textAlign: 'center', padding: 35 }}>No transactions yet. Add your first transaction!</Text>
            ) : null}
          </View>
        </View>

        <View style={panel}>
          {/* the header's margin-bottom 23 and .budget-amount's margin-top 32 are adjacent block margins: they collapse to 32 */}
          <PanelHeader title="Monthly Budget" text="Your spending progress" mb={32} />
          {/* .budget-amount (338-352): a row on the baseline, gap 8, margin 32px 0 20px; h2 27px; span 12px #9aa3b4 */}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 20 }}>
            <Text style={font(27, 700)}>₹{toLocaleIN(totalExpenses)}</Text>
            <Text style={font(12, 400, C.muted2)}>of ₹{toLocaleIN(totalBudget)}</Text>
          </View>
          <ProgressTrack pct={budgetPercentage} />
          {/* .budget-note (368-372): #929bad, 12px, margin-top 15 */}
          <Text style={[font(12, 400, C.muted), { marginTop: 15 }]}>
            {totalBudget === 0
              ? 'Create a budget to track your spending.'
              : `₹${toLocaleIN(remainingBudget)} ${remainingBudget >= 0 ? 'remaining' : 'over budget'}`}
          </Text>
        </View>
      </View>
    </Shell>
  );
}
