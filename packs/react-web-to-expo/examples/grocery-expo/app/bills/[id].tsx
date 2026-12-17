// Port of src/pages/BillDetail.jsx (route `/bills/:id`, routing.01).
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { useToast } from '../../src/toast';
import { Shell, go, goBack } from '../../src/components/Shell';
import { PageHeader } from '../../src/components/PageHeader';
import { Btn, EmptyState } from '../../src/components/ui';
import { ConfirmDialog } from '../../src/components/Modal';
import { InvoiceTemplate } from '../../src/components/InvoiceTemplate';
import { money, formatDate, num } from '../../src/utils/format';
import { downloadCsv } from '../../src/utils/csv';
import { R } from '../../src/theme';

export default function BillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { bills, settings, deleteBill, theme: t } = useStore();
  const sym = settings.currencySymbol;
  const bill = bills.find((b) => b.id === id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!bill) {
    return (
      <Shell>
        <EmptyState
          icon="🔍"
          title="Bill not found"
          message="This bill may have been deleted."
          action={<Btn label="Back to bills" variant="primary" link onPress={() => goBack('/bills')} />}
        />
      </Shell>
    );
  }

  // window.print() has no counterpart in the app (no print rule in the pack): the buttons tell the user so.
  const print = () => toast.info('Printing is not available in the app. Use ⬇ CSV to share the invoice.');

  const exportCsv = () => {
    const headers = ['#', 'Item', 'Qty', 'Unit', 'Price', 'Discount', 'Amount'];
    const rows: (string | number)[][] = [];
    (bill.items || []).forEach((it, i) => {
      const gross = num(it.qty) * num(it.price);
      const disc = num(it.itemDiscount);
      rows.push([i + 1, it.name, String(it.qty), it.unit, num(it.price).toFixed(2), disc.toFixed(2), (gross - disc).toFixed(2)]);
      for (const a of it.accessories || []) {
        rows.push(['', `  + accessory: ${a.name}`, String(a.qty), a.unit, num(a.price).toFixed(2), '', (num(a.qty) * num(a.price)).toFixed(2)]);
      }
    });
    rows.push([], ['Subtotal', '', '', '', '', '', num(bill.subtotal).toFixed(2)]);
    if (num(bill.itemDiscountTotal) > 0) rows.push(['Item discounts', '', '', '', '', '', (-num(bill.itemDiscountTotal)).toFixed(2)]);
    rows.push(['Discount', '', '', '', '', '', (-num(bill.discountAmount)).toFixed(2)]);
    rows.push(['Tax', '', '', '', '', '', num(bill.taxAmount).toFixed(2)]);
    rows.push(['Shipping', '', '', '', '', '', num(bill.shipping).toFixed(2)]);
    if (num(bill.roundOffAmount) !== 0) rows.push(['Round off', '', '', '', '', '', num(bill.roundOffAmount).toFixed(2)]);
    rows.push(['Total', '', '', '', '', '', num(bill.total).toFixed(2)]);
    rows.push(['Amount paid', '', '', '', '', '', num(bill.amountPaid).toFixed(2)]);
    rows.push(['Balance due', '', '', '', '', '', num(bill.balance).toFixed(2)]);
    downloadCsv(`invoice-${bill.invoiceNo}`, headers, rows);
    toast.success('Invoice exported');
  };

  const handleDelete = () => {
    deleteBill(bill.id);
    toast.success(`Bill ${bill.invoiceNo} deleted · stock restored`);
    goBack('/bills');
  };

  const overlay = confirmDelete ? (
    <ConfirmDialog
      title="Delete bill?"
      message={`Invoice ${bill.invoiceNo} for ${money(bill.total, sym)} will be removed and its inventory stock restored.`}
      onConfirm={handleDelete}
      onCancel={() => setConfirmDelete(false)}
    />
  ) : null;

  return (
    <Shell overlay={overlay}>
      <PageHeader
        title={`Invoice ${bill.invoiceNo}`}
        subtitle={`${bill.customerName} · ${formatDate(bill.date)} · ${money(bill.total, sym)}`}
        icon="🧾"
        actions={
          // `.no-print.row-actions`: inline-flex, gap 5, wrap, `justify-content: flex-end`
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 5, rowGap: 5, alignItems: 'center', justifyContent: 'flex-end', flexShrink: 1 }}>
            <Btn label="← Back" variant="ghost" hero link onPress={() => goBack('/bills')} />
            <Btn label="⬇ CSV" variant="ghost" hero onPress={exportCsv} />
            <Btn label="🖨️ Print" variant="ghost" hero onPress={print} />
            <Btn label="✏️ Edit" variant="ghost" hero link onPress={() => go(`/billing/${bill.id}`)} />
            <Btn label="🗑️ Delete" variant="ghostDanger" hero onPress={() => setConfirmDelete(true)} />
            <Btn label="💾 Print / Save PDF" variant="primary" onPress={print} />
          </View>
        }
      />

      {/* `.card.invoice-card`: padding 0, overflow hidden */}
      <View
        style={{
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: R.card,
          overflow: 'hidden',
          shadowColor: '#0b0b0d',
          shadowOpacity: 0.05,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        }}
      >
        <InvoiceTemplate bill={bill} settings={settings} />
      </View>
    </Shell>
  );
}
