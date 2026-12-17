// Port of src/components/InvoiceTemplate.jsx (`.invoice`, padding 34). Printing is not ported (layout.md "Not ported").
import { Text, View } from 'react-native';
import { useTheme } from '../store';
import { BASE, font } from '../theme';
import { money, num, round2, formatDate, amountInWords } from '../utils/format';
import { lineTotal, itemGross, itemDiscount, accessoryTotal } from '../utils/invoice';
import type { Bill, Settings } from '../types';
import { Table, TD, TD_STRONG, txt, type Row } from './table';

const SMALL = font(12);
const META = font(13);
const META_STRONG = font(13, 700);
// `.invoice-table thead th`: 11 px, uppercase, letter-spacing 0.05em, muted; a th is bold by default.
const INV_TH = font(11, 700, 1.5, { em: 0.05, upper: true });

export function InvoiceTemplate({ bill, settings }: { bill: Bill; settings: Settings }) {
  const t = useTheme();
  const sym = settings.currencySymbol;
  const taxLabel = num(bill.taxRate) ? `Tax (${num(bill.taxRate)}%)` : 'Tax';
  const discountLabel = num(bill.discountValue) > 0 && bill.discountType === 'percent' ? `Discount (${num(bill.discountValue)}%)` : 'Discount';
  const status = bill.status === 'paid' ? 'PAID' : bill.status === 'partial' ? 'PARTIAL' : 'UNPAID';
  const statusColor = bill.status === 'paid' ? t.success : bill.status === 'partial' ? t.warn : t.danger;
  const showItemDiscount = num(bill.itemDiscountTotal) > 0;
  const totalWords = amountInWords(num(bill.total));
  const muted = { color: t.textMuted };
  const address = [settings.address, [settings.city, settings.state].filter(Boolean).join(', '), settings.pincode].filter(Boolean).join(', ');

  const headers = ['#', 'Item', 'Qty', 'Unit', 'Price', ...(showItemDiscount ? ['Discount'] : []), 'Amount'];
  const rows: Row[] = [];
  (bill.items || []).forEach((it, i) => {
    const gross = itemGross(it);
    const disc = itemDiscount(it);
    const accTotal = accessoryTotal(it);
    const total = lineTotal(it);
    const baseAmount = accTotal > 0 || disc > 0 ? round2(gross - disc) : total;
    const c = (s: string, st = TD, color = t.text) => ({ node: <Text style={[st, { color }]}>{s}</Text>, spec: txt(s, st) });
    rows.push({
      key: it.id || String(i),
      cells: [
        c(String(i + 1)),
        c(it.name),
        c(String(num(it.qty))),
        c(it.unit, TD, t.textMuted),
        c(money(it.price, sym)),
        ...(showItemDiscount ? [c(disc > 0 ? `− ${money(disc, sym)}` : '—')] : []),
        c(money(baseAmount, sym), TD_STRONG),
      ],
    });
    for (const [ai, a] of (it.accessories || []).entries()) {
      const name = `↳ 🎁 ${a.name}${num(a.qty) > 1 ? ` × ${num(a.qty)}` : ''}`;
      const ac = (s: string, color = t.text) => ({ node: <Text style={[font(12.5), { color }]}>{s}</Text>, spec: txt(s, font(12.5)) });
      rows.push({
        key: `${it.id || i}-acc-${a.id || ai}`,
        cells: [
          { node: null, spec: txt('') },
          ac(name, t.textMuted),
          ac(String(num(a.qty)), t.textMuted),
          ac(a.unit, t.textMuted),
          ac(money(a.price, sym), t.textMuted),
          ...(showItemDiscount ? [{ node: null, spec: txt('') }] : []),
          ac(money(round2(num(a.qty) * num(a.price)), sym)),
        ],
      });
    }
  });

  const SumRow = ({ label, value, kind }: { label: string; value: string; kind?: 'total' | 'grand' }) => {
    const st = kind === 'grand' ? font(17, 800) : kind === 'total' ? font(15, 700) : font(BASE);
    return (
      <View
        style={[
          { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
          kind === 'total' ? { borderTopWidth: 1, borderTopColor: t.border, marginTop: 4, paddingTop: 9 } : null,
          kind === 'grand' ? { borderTopWidth: 2, borderTopColor: t.text, marginTop: 4, paddingTop: 9 } : null,
        ]}
      >
        <Text style={[st, { color: t.text }]}>{label}</Text>
        <Text style={[st, { color: t.text }]}>{value}</Text>
      </View>
    );
  };

  return (
    <View style={{ padding: 34, backgroundColor: t.surface }}>
      {/* `.invoice-head`: flex, wrap, space-between, gap 20, border-bottom 2 solid text, padding-bottom 18, margin-bottom 18 */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 20,
          borderBottomWidth: 2,
          borderBottomColor: t.text,
          paddingBottom: 18,
          marginBottom: 18,
        }}
      >
        <View style={{ flexDirection: 'row', columnGap: 12, alignItems: 'flex-start', flexShrink: 1 }}>
          <View style={{ width: 46, height: 46, borderRadius: 10, backgroundColor: t.markBg, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={[font(22), { color: t.markFg }]}>🛒</Text>
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text accessibilityRole="header" style={[font(26, 400, 1.1, { serif: true }), { color: t.text, marginBottom: 2 }]}>
              {settings.shopName}
            </Text>
            {settings.tagline ? <Text style={[SMALL, muted]}>{settings.tagline}</Text> : null}
            <Text style={[SMALL, muted]}>{address}</Text>
            {settings.phone ? <Text style={[SMALL, muted]}>Phone: {settings.phone}</Text> : null}
            {settings.email ? <Text style={[SMALL, muted]}>Email: {settings.email}</Text> : null}
            {settings.gstin ? <Text style={[SMALL, muted]}>GSTIN: {settings.gstin}</Text> : null}
          </View>
        </View>
        {/* `.invoice-meta { min-width: 200px }` */}
        <View style={{ minWidth: 200 }}>
          <Text style={[font(30, 400, 1.5, { serif: true, em: 0.04 }), { color: t.text, textAlign: 'right' }]}>INVOICE</Text>
          {/* `.invoice-status`: inline-block, padding 2 10, round, 11 px 700, letter-spacing 0.04em, margin-bottom 8, border currentColor */}
          <View style={{ alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: statusColor, marginBottom: 8 }}>
            <Text style={[font(11, 700, 1.5, { em: 0.04 }), { color: statusColor }]}>{status}</Text>
          </View>
          {[
            ['Invoice no.', bill.invoiceNo],
            ['Date', formatDate(bill.date)],
            ...(bill.dueDate ? [['Due date', formatDate(bill.dueDate)]] : []),
            ['Payment', bill.paymentMethod || '—'],
          ].map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', columnGap: 18, paddingVertical: 3 }}>
              <Text style={[META, { color: t.text }]}>{k}</Text>
              <Text style={[META_STRONG, { color: t.text }]}>{v}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* `.invoice-parties` (grid, gap 14, margin-bottom 18) holding `.invoice-billto` (margin-bottom 18) */}
      <View style={{ marginBottom: 18 }}>
        <View style={{ marginBottom: 18 }}>
          <Text style={[SMALL, muted]}>BILLED TO</Text>
          <Text style={[font(BASE, 700), { color: t.text }]}>{bill.customerName}</Text>
          {bill.customerPhone ? <Text style={[SMALL, muted]}>Phone: {bill.customerPhone}</Text> : null}
          {bill.customerAddress ? <Text style={[SMALL, muted]}>{bill.customerAddress}</Text> : null}
          {bill.customerGstin ? <Text style={[SMALL, muted]}>GSTIN: {bill.customerGstin}</Text> : null}
        </View>
      </View>

      <View style={{ marginBottom: 18 }}>
        <Table headers={headers} rows={rows} padV={9} padH={10} thStyle={INV_TH} thNowrap={false} thColor={t.textMuted} clip lastBorder />
      </View>

      {/* `.invoice-summary { margin-left: auto; max-width: 320px }` */}
      <View style={{ marginLeft: 'auto', maxWidth: 320, width: '100%' }}>
        <SumRow label="Subtotal" value={money(bill.subtotal, sym)} />
        {showItemDiscount ? <SumRow label="Item discounts" value={`− ${money(bill.itemDiscountTotal, sym)}`} /> : null}
        {num(bill.discountAmount) > 0 ? <SumRow label={discountLabel} value={`− ${money(bill.discountAmount, sym)}`} /> : null}
        {num(bill.taxAmount) > 0 ? <SumRow label={taxLabel} value={`+ ${money(bill.taxAmount, sym)}`} /> : null}
        {num(bill.shipping) > 0 ? <SumRow label="Shipping" value={`+ ${money(bill.shipping, sym)}`} /> : null}
        {num(bill.roundOffAmount) !== 0 ? (
          <SumRow label="Round off" value={`${num(bill.roundOffAmount) >= 0 ? '+' : '−'} ${money(Math.abs(num(bill.roundOffAmount)), sym)}`} />
        ) : null}
        <SumRow label="Total" value={money(bill.total, sym)} kind="total" />
        <SumRow label="Amount paid" value={`− ${money(bill.amountPaid, sym)}`} />
        <SumRow label="Balance due" value={money(bill.balance, sym)} kind="grand" />
      </View>

      {/* `.invoice-words`: margin 14 0 4, padding 10 12, surface-2, radius 8, border; muted small; strong + text in one run */}
      <View
        style={{
          marginTop: 14,
          marginBottom: 4,
          paddingVertical: 10,
          paddingHorizontal: 12,
          backgroundColor: t.surface2,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: t.border,
        }}
      >
        <Text style={[SMALL, muted]}>
          <Text style={{ fontWeight: '700' }}>Amount in words:</Text> {totalWords}
        </Text>
      </View>

      {bill.notes || bill.terms ? (
        <View style={{ rowGap: 12, marginTop: 18 }}>
          {bill.notes ? (
            <View style={{ padding: 12, backgroundColor: t.surface2, borderRadius: 8 }}>
              <Text style={[SMALL, muted]}>NOTES</Text>
              <Text style={[font(BASE), { color: t.text }]}>{bill.notes}</Text>
            </View>
          ) : null}
          {bill.terms ? (
            <View style={{ padding: 12, backgroundColor: t.surface2, borderRadius: 8 }}>
              <Text style={[SMALL, muted]}>TERMS &amp; CONDITIONS</Text>
              <Text style={[font(BASE), { color: t.text }]}>{bill.terms}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* `.invoice-foot`: centred, margin-top 24, border-top, padding-top 14, muted small; JSX pieces in one text (text.12) */}
      <View style={{ marginTop: 24, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 14 }}>
        <Text style={[SMALL, muted, { textAlign: 'center' }]}>
          {`Thank you for shopping at ${settings.shopName}! · This is a computer-generated invoice.`}
        </Text>
      </View>
    </View>
  );
}

