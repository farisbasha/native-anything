// One made-up household budget, written through Actual's own API package and uploaded to the sync-server.
// Usage: node seed.mjs <actual-checkout>/packages/api <server-url> <api-data-dir>
// Every name here is invented for this proof (no bank, shop or person). Dates are fixed (July to 15 December 2026) and every
// amount comes from a seeded generator, so the budget is the same on every run.
import { createRequire } from 'node:module';
import path from 'node:path';

const [apiDir, serverURL, dataDir] = process.argv.slice(2);
const require = createRequire(path.join(apiDir, 'package.json'));
const api = require(path.join(apiDir, 'dist/index.js'));

let s = 20261215;
const rand = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (lo, hi) => Math.round(lo + (hi - lo) * rand());
const pick = (list) => list[Math.floor(rand() * list.length)];
const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const LAST_DAY = '2026-12-15';
const day = (month, d) => `${month}-${String(d).padStart(2, '0')}`;

const accounts = [
  { key: 'checking', name: 'Everyday Checking', balance: 482000 },
  { key: 'savings', name: 'Joint Savings', balance: 1265000 },
  { key: 'card', name: 'Rewards Card', balance: -38450 },
  { key: 'cash', name: 'Cash Envelope', balance: 24000 },
  { key: 'retire', name: 'Retirement Fund', balance: 6842000, offbudget: true },
  { key: 'invest', name: 'Index Portfolio', balance: 2118000, offbudget: true },
  { key: 'home', name: 'Home Equity', balance: 9650000, offbudget: true },
];

const groups = [
  { name: 'Home', cats: [['Housing', 195000], ['Utilities', 18000], ['Internet & Phone', 11500], ['Home Upkeep', 15000]] },
  { name: 'Daily Living', cats: [['Groceries', 72000], ['Dining Out', 26000], ['Transport', 9000], ['Fuel', 16000], ['Personal Care', 7000]] },
  { name: 'Family', cats: [['Childcare', 65000], ['School', 8000], ['Pets', 9000]] },
  { name: 'Lifestyle', cats: [['Entertainment', 12000], ['Clothing', 15000], ['Gifts', 10000], ['Subscriptions', 4500], ['Travel', 30000]] },
  { name: 'Savings Goals', cats: [['Emergency Fund', 40000], ['Vacation', 25000], ['New Car', 30000]] },
];

// generic descriptions, not business names, so that no capture shows a real company
const payees = {
  salary: 'Employer Payroll',
  freelance: 'Freelance Client',
  rent: 'Landlord',
  utilities: 'Power & Water Utility',
  internet: 'Home Internet',
  phone: 'Mobile Phone Plan',
  groceries: ['Corner Grocery', 'Farmers Market', 'Bulk Food Store'],
  dining: ['Neighbourhood Cafe', 'Noodle Bar', 'Pizza Place', 'Brunch Spot'],
  transport: 'City Transit',
  fuel: ['Fuel Station', 'Highway Fuel Stop'],
  care: 'Barber',
  childcare: 'Daycare',
  school: 'School Fund',
  pets: 'Pet Store',
  entertainment: ['Cinema', 'Bookshop', 'Climbing Gym'],
  clothing: 'Clothing Store',
  gifts: 'Gift Shop',
  subscriptions: ['Music Streaming', 'Cloud Storage', 'News Subscription'],
  travel: 'Train Tickets',
  upkeep: 'Hardware Store',
};

await api.init({ dataDir, serverURL, password: 'rwa-demo' });
await api.runImport('Harbor Lane Household', async () => {
  // a new budget starts with Actual's default categories: keep only the income group and its "Starting Balances"
  for (const g of await api.getCategoryGroups()) {
    if (!g.is_income) await api.deleteCategoryGroup(g.id);
  }
  const income = (await api.getCategoryGroups()).find((g) => g.is_income);
  for (const c of income.categories ?? []) {
    if (c.name !== 'Starting Balances') await api.deleteCategory(c.id);
  }
  const cat = {};
  cat.Salary = await api.createCategory({ name: 'Salary', group_id: income.id, is_income: true });
  cat.Freelance = await api.createCategory({ name: 'Freelance', group_id: income.id, is_income: true });
  for (const g of groups) {
    const id = await api.createCategoryGroup({ name: g.name });
    for (const [name] of g.cats) cat[name] = await api.createCategory({ name, group_id: id });
  }

  const acct = {};
  for (const a of accounts) {
    acct[a.key] = await api.createAccount({ name: a.name, offbudget: Boolean(a.offbudget) }, a.balance);
  }
  const payeeIds = {};
  const payee = async (name) => {
    if (!payeeIds[name]) payeeIds[name] = await api.createPayee({ name });
    return payeeIds[name];
  };
  const transferTo = async (key) => (await api.getPayees()).find((p) => p.transfer_acct === acct[key]).id;

  const tx = { checking: [], card: [], cash: [], savings: [] };
  const add = async (where, date, amount, payeeName, category, notes) => {
    if (date > LAST_DAY) return;
    tx[where].push({ date, amount, payee: await payee(payeeName), category: cat[category], notes });
  };
  for (const m of months) {
    await add('checking', day(m, 1), 385000, payees.salary, 'Salary');
    await add('checking', day(m, 15), 385000, payees.salary, 'Salary');
    if (rand() < 0.6) await add('checking', day(m, between(8, 26)), between(42000, 128000), payees.freelance, 'Freelance', 'Brand refresh');
    await add('checking', day(m, 1), -195000, payees.rent, 'Housing');
    await add('checking', day(m, 4), -between(9800, 17600), payees.utilities, 'Utilities');
    await add('checking', day(m, 6), -6500, payees.internet, 'Internet & Phone');
    await add('checking', day(m, 9), -4800, payees.phone, 'Internet & Phone');
    await add('checking', day(m, 2), -65000, payees.childcare, 'Childcare');
    for (let i = 0; i < 7; i++) await add('card', day(m, between(1, 28)), -between(3800, 16500), pick(payees.groceries), 'Groceries');
    for (let i = 0; i < 5; i++) await add('card', day(m, between(1, 28)), -between(1600, 7800), pick(payees.dining), 'Dining Out');
    for (let i = 0; i < 3; i++) await add('card', day(m, between(1, 28)), -between(3500, 6200), pick(payees.fuel), 'Fuel');
    await add('cash', day(m, between(3, 25)), -between(1200, 3600), payees.transport, 'Transport');
    await add('cash', day(m, between(3, 25)), -between(2500, 4500), payees.care, 'Personal Care');
    await add('card', day(m, between(5, 25)), -between(2200, 8400), payees.pets, 'Pets');
    for (let i = 0; i < 2; i++) await add('card', day(m, between(1, 28)), -between(1400, 5200), pick(payees.entertainment), 'Entertainment');
    for (const sub of payees.subscriptions) await add('card', day(m, 12), -between(599, 1499), sub, 'Subscriptions');
    if (rand() < 0.5) await add('card', day(m, between(1, 28)), -between(4500, 18900), payees.clothing, 'Clothing');
    if (rand() < 0.4) await add('checking', day(m, between(1, 28)), -between(2500, 14000), payees.upkeep, 'Home Upkeep');
    if (m === '2026-08') await add('card', day(m, 18), -84600, payees.travel, 'Travel', 'Summer trip');
    if (m === '2026-09') await add('checking', day(m, 3), -12500, payees.school, 'School', 'Autumn term');
    if (m === '2026-12') await add('card', day(m, 10), -16800, payees.gifts, 'Gifts', 'Holiday gifts');
  }
  // the starting balance Actual writes with a new account is dated today: move it to the day before the first month
  for (const a of accounts) {
    for (const t of await api.getTransactions(acct[a.key], '2000-01-01', '2100-01-01')) {
      if (t.starting_balance_flag) await api.updateTransaction(t.id, { date: '2026-06-30' });
    }
  }
  for (const [where, list] of Object.entries(tx)) await api.addTransactions(acct[where], list, { learnCategories: false });

  // transfers: savings every month, the card paid from checking
  for (const m of months) {
    await api.addTransactions(acct.checking, [
      { date: day(m, 2), amount: -50000, payee: await transferTo('savings'), notes: 'Monthly saving' },
      { date: day(m, 14), amount: -between(90000, 140000), payee: await transferTo('card'), notes: 'Card payment' },
    ], { runTransfers: true });
  }

  for (const m of months) {
    for (const g of groups) for (const [name, amount] of g.cats) await api.setBudgetAmount(m, cat[name], amount);
  }
});
await api.shutdown();
console.log('seeded: Harbor Lane Household');
