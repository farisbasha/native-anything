// Port of src/pages/Settings.jsx (route `/settings`, routing.01).
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useStore } from '../src/store';
import { useToast } from '../src/toast';
import { Shell } from '../src/components/Shell';
import { PageHeader } from '../src/components/PageHeader';
import { Btn, Card, CardHead, Field, Input, Select } from '../src/components/ui';
import { ConfirmDialog } from '../src/components/Modal';
import { exportBackup } from '../src/utils/storage';
import { downloadFile } from '../src/utils/csv';
import { BASE, R, SANS, font } from '../src/theme';
import type { Settings as SettingsT } from '../src/types';

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (C$)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
];
const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ value: c.code, label: c.label }));

type Form = Omit<SettingsT, 'taxRate' | 'lowStockThreshold'> & { taxRate: string; lowStockThreshold: string };
const toForm = (s: SettingsT): Form => ({ ...s, taxRate: String(s.taxRate ?? 0), lowStockThreshold: String(s.lowStockThreshold ?? 10) });

export default function Settings() {
  const { settings, updateSettings, resetAll, loadDemo, db, customers, products, bills, theme: t } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<Form>(() => toForm(settings));
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);

  // keep the local form in sync when settings change elsewhere (demo / reset / save)
  useEffect(() => setForm(toForm(settings)), [settings]);

  const set = (key: keyof Form) => (v: string) => setForm((s) => ({ ...s, [key]: v }));

  const save = () => {
    updateSettings({ ...form, taxRate: Number(form.taxRate) || 0, lowStockThreshold: Number(form.lowStockThreshold) || 0 });
    toast.success('Settings saved');
  };

  const setCurrency = (code: string) => {
    const cur = CURRENCIES.find((c) => c.code === code);
    setForm((s) => ({ ...s, currency: code, currencySymbol: cur ? cur.symbol : s.currencySymbol }));
  };

  const backup = () => {
    downloadFile(`grocerymart-backup-${new Date().toISOString().slice(0, 10)}.json`, exportBackup(db));
    toast.success('Backup downloaded');
  };

  // The labels have no `for` and wrap nothing, so each input's accessible name is its value (form.01, form.04): no label here.
  const field = (label: string, key: keyof Form, opts: { numeric?: boolean; placeholder?: string } = {}) => (
    <Field label={label}>
      <Input value={String(form[key] ?? '')} onChangeText={set(key)} keyboardType={opts.numeric ? 'decimal-pad' : undefined} placeholder={opts.placeholder} />
    </Field>
  );

  const strong = (n: number) => <Text style={{ fontWeight: '700', fontFamily: SANS }}>{String(n)}</Text>;

  const overlay = (
    <>
      {confirmDemo ? (
        <ConfirmDialog
          title="Load demo data?"
          message="This replaces all current data with a sample shop, customers, products and bills."
          confirmLabel="Load demo"
          danger={false}
          onConfirm={() => {
            loadDemo();
            toast.success('Demo data loaded');
            setConfirmDemo(false);
          }}
          onCancel={() => setConfirmDemo(false)}
        />
      ) : null}
      {confirmReset ? (
        <ConfirmDialog
          title="Reset all data?"
          message="This permanently deletes all customers, products, bills and settings in this browser. This cannot be undone."
          confirmLabel="Reset everything"
          onConfirm={() => {
            resetAll();
            toast.success('All data cleared');
            setConfirmReset(false);
          }}
          onCancel={() => setConfirmReset(false)}
        />
      ) : null}
    </>
  );

  return (
    <Shell overlay={overlay}>
      <PageHeader title="Settings" subtitle="Shop profile, billing defaults, currency & data" icon="⚙" />

      {/* `.settings-grid`: one column at this width, gap 18 */}
      <View style={{ rowGap: 18 }}>
        <Card>
          <CardHead title="🏪 Shop profile" />
          {/* `.form-grid`: one column at <= 720 px, gap 14 */}
          <View style={{ rowGap: 14 }}>
            {field('Shop name', 'shopName')}
            {field('Tagline', 'tagline')}
            {field('Address', 'address')}
            {field('City', 'city')}
            {field('State', 'state')}
            {field('Pincode', 'pincode')}
            {field('Phone', 'phone')}
            {field('Email', 'email')}
            {field('GSTIN', 'gstin')}
          </View>
        </Card>

        <Card>
          <CardHead title="🧾 Billing defaults" />
          <View style={{ rowGap: 14 }}>
            <Field label="Currency">
              <Select value={form.currency ?? 'INR'} options={CURRENCY_OPTIONS} onChange={setCurrency} />
            </Field>
            {field('Currency symbol', 'currencySymbol')}
            {field('Default tax rate %', 'taxRate', { numeric: true })}
            {field('Invoice prefix', 'invoicePrefix', { placeholder: 'INV' })}
            {field('Low-stock threshold', 'lowStockThreshold', { numeric: true })}
          </View>
        </Card>

        <Card>
          {/* `.form-actions` with `justify-content: flex-end`, margin-top 4 */}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', columnGap: 10, marginTop: 4 }}>
            <Btn label="💾 Save settings" variant="primary" onPress={save} />
          </View>
        </Card>
      </View>

      <Card>
        <CardHead title="💾 Data & backup" />
        {/* `p.muted.small`: its top margin collapses into the card head's 16; the strong counts are nested runs (text.02) */}
        <Text style={[font(12, 400, 1.5), { color: t.textMuted }]}>
          Everything is stored locally in your browser (localStorage). Nothing is sent to any server. Currently: {strong(customers.length)} customers,{' '}
          {strong(products.length)} products, {strong(bills.length)} bills.
        </Text>
        {/* `.row-actions.wrap`: flex-start, gap 5, wrap, margin-top 12 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center', marginTop: 12 }}>
          <Btn label="⬇ Backup (JSON)" variant="ghost" onPress={backup} />
          {/* `<label class="btn btn-ghost">` around a hidden file input: a text the web tree lists, not a button. A phone has
              no file input; restoring a backup is not ported (logged). */}
          <View
            onTouchEnd={() => toast.info('Restoring a backup file is not available in the app.')}
            style={{ paddingVertical: 9, paddingHorizontal: 15, borderRadius: R.sm, borderWidth: 1, borderColor: t.borderStrong, backgroundColor: t.surface }}
          >
            <Text style={[font(BASE, 500, 1.5), { color: t.text }]}>⬆ Restore backup</Text>
          </View>
          <Btn label="✨ Load demo data" variant="ghost" onPress={() => setConfirmDemo(true)} />
          <Btn label="🗑️ Reset all data" variant="ghostDanger" onPress={() => setConfirmReset(true)} />
        </View>
      </Card>
    </Shell>
  );
}
