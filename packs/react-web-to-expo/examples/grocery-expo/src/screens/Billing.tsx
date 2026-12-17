// Port of src/pages/Billing.jsx (routes `/billing` and `/billing/:id`). No registered state shows this page; the behaviour
// (customer pick or walk-in, items with products, quantity stepper, accessories and presets, discounts, tax, shipping,
// round-off, payment, validation, save, reset, quick-add customer) is ported; the one-column layout at <= 720 px is
// followed (`.billing-layout`, `.form-grid` and `.item-row` media rules), without measured detail (logged).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../store';
import { useToast } from '../toast';
import { Shell, go } from '../components/Shell';
import { PageHeader } from '../components/PageHeader';
import { Btn, Card, CardHead, Field, Input, Select, Checkbox, Badge, IconBtn } from '../components/ui';
import { Modal } from '../components/Modal';
import { CustomerForm } from '../components/forms';
import { money, num, round2, todayISO, uid } from '../utils/format';
import { computeTotals, nextInvoiceNo, paymentStatus, lineTotal, itemGross, itemDiscount, accessoryTotal } from '../utils/invoice';
import { BASE, R, font } from '../theme';
import type { CustomerInput } from '../store';

const PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Wallet', 'Other'];
const ACCESSORY_PRESETS = ['Shopping Bag', 'Paper Bag', 'Gift Wrap', 'Cutlery Set', 'Ice Bag', 'Silica Gel Pack', 'Sticker / Label', 'Carry Box', 'Free Sample', 'Reusable Bag'];

interface AccForm {
  id: string;
  productId: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
}
interface ItemForm {
  id: string;
  productId: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
  itemDiscount: string;
  accessories: AccForm[];
}
const emptyAccessory = (): AccForm => ({ id: uid(), productId: '', name: '', unit: '', qty: '1', price: '0' });
const emptyItem = (): ItemForm => ({ id: uid(), productId: '', name: '', unit: '', qty: '1', price: '0', itemDiscount: '0', accessories: [] });

const SMALL = font(12);
const STRONG = font(BASE, 600);

function Row2({ children }: { children: ReactNode }) {
  // `.item-row` at <= 720 px: two columns, gap 8
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 8 }}>{children}</View>;
}
const HALF = { flexGrow: 1, flexBasis: 0, minWidth: 120 } as const;

export function BillingScreen({ editId, presetCustomer }: { editId?: string; presetCustomer?: string }) {
  const toast = useToast();
  const { db, settings, customers, products, bills, addCustomer, saveBill, theme: t } = useStore();
  const sym = settings.currencySymbol;
  const editing = editId ? bills.find((b) => b.id === editId) ?? null : null;

  const [customerId, setCustomerId] = useState(presetCustomer || '');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInAddress, setWalkInAddress] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const [invoiceNo, setInvoiceNo] = useState(() => nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1));
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<ItemForm[]>([emptyItem()]);
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('0');
  const [taxRate, setTaxRate] = useState(String(settings.taxRate ?? 0));
  const [shipping, setShipping] = useState('0');
  const [roundOff, setRoundOff] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [paidTouched, setPaidTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [errors, setErrors] = useState<{ items?: string }>({});

  // ---- prefill when editing ----
  useEffect(() => {
    if (!editing) return;
    setCustomerId(editing.customerId || '');
    setWalkInName(editing.customerId ? '' : editing.customerName || '');
    setWalkInPhone(editing.customerPhone || '');
    setWalkInAddress(editing.customerAddress || '');
    setCustomerGstin(editing.customerGstin || '');
    setInvoiceNo(editing.invoiceNo || '');
    setDate(editing.date || todayISO());
    setDueDate(editing.dueDate || '');
    setItems(
      (editing.items || []).map((it) => ({
        id: it.id || uid(),
        productId: it.productId || '',
        name: it.name || '',
        unit: it.unit || '',
        qty: String(it.qty ?? 1),
        price: String(it.price ?? 0),
        itemDiscount: String(it.itemDiscount ?? 0),
        accessories: (it.accessories || []).map((a) => ({
          id: a.id || uid(),
          productId: a.productId || '',
          name: a.name || '',
          unit: a.unit || '',
          qty: String(a.qty ?? 1),
          price: String(a.price ?? 0),
        })),
      })),
    );
    setDiscountType(editing.discountType || 'flat');
    setDiscountValue(String(editing.discountValue ?? 0));
    setTaxRate(String(editing.taxRate ?? settings.taxRate ?? 0));
    setShipping(String(editing.shipping ?? 0));
    setRoundOff(editing.roundOff ?? false);
    setPaymentMethod(editing.paymentMethod || 'Cash');
    setAmountPaid(String(editing.amountPaid ?? ''));
    setPaidTouched(true);
    setNotes(editing.notes || '');
    setTerms(editing.terms || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  // ---- totals ----
  const cleanItems = useMemo(
    () =>
      items
        .filter((it) => it.name.trim() !== '')
        .map((it) => ({
          ...it,
          qty: num(it.qty),
          price: round2(num(it.price)),
          itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
          accessories: it.accessories
            .map((a) => {
              const linked = a.productId ? products.find((p) => p.id === a.productId) : null;
              const name = (a.name || '').trim() || (linked ? linked.name : '');
              return { ...a, name, qty: num(a.qty), price: round2(num(a.price)) };
            })
            .filter((a) => a.name !== ''),
        })),
    [items, products],
  );

  const totals = useMemo(
    () => computeTotals({ items: cleanItems, discountType, discountValue: num(discountValue), taxRate: num(taxRate), shipping: num(shipping), roundOff }),
    [cleanItems, discountType, discountValue, taxRate, shipping, roundOff],
  );
  const effectivePaid = paidTouched ? Math.max(0, num(amountPaid)) : totals.total;
  const { status: payStatus, balance } = paymentStatus(totals.total, effectivePaid);

  // ---- stock availability ----
  const stockWarnings = useMemo(() => {
    const restored = new Map<string, number>();
    const addNeeded = (m: Map<string, number>, pid: string | null | undefined, qty: unknown) => {
      if (pid) m.set(pid, (m.get(pid) || 0) + num(qty));
    };
    if (editing)
      for (const it of editing.items || []) {
        addNeeded(restored, it.productId, it.qty);
        for (const a of it.accessories || []) addNeeded(restored, a.productId, a.qty);
      }
    const needed = new Map<string, number>();
    for (const it of cleanItems) {
      addNeeded(needed, it.productId, it.qty);
      for (const a of it.accessories) addNeeded(needed, a.productId, a.qty);
    }
    const warns: string[] = [];
    for (const [pid, qty] of needed) {
      const p = products.find((x) => x.id === pid);
      if (!p) continue;
      const available = num(p.stock) + (restored.get(pid) || 0);
      if (qty > available) warns.push(`${p.name}: need ${qty} ${p.unit}, only ${available} in stock`);
    }
    return warns;
  }, [cleanItems, products, editing]);

  // ---- item editing ----
  const patchItem = (itemId: string, patch: (it: ItemForm) => ItemForm) => setItems((list) => list.map((it) => (it.id === itemId ? patch(it) : it)));
  const setItem = (itemId: string, key: keyof ItemForm) => (value: string) => patchItem(itemId, (it) => ({ ...it, [key]: value }));
  const addItem = () => setItems((list) => [...list, emptyItem()]);
  const removeItem = (itemId: string) => setItems((list) => (list.length > 1 ? list.filter((it) => it.id !== itemId) : [emptyItem()]));
  const pickProduct = (itemId: string, productId: string) => {
    if (!productId) return patchItem(itemId, (it) => ({ ...it, productId: '', name: '', unit: '', price: '0' }));
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    patchItem(itemId, (it) => ({ ...it, productId, name: p.name, unit: p.unit, price: String(num(p.price)), qty: it.qty && num(it.qty) ? it.qty : '1' }));
  };
  const adjustQty = (itemId: string, delta: number) => patchItem(itemId, (it) => ({ ...it, qty: String(Math.max(0, round2(num(it.qty) + delta))) }));

  // ---- accessory editing ----
  const addAccessory = (itemId: string, presetName = '') => {
    const acc = { ...emptyAccessory(), name: presetName };
    if (presetName) {
      const p = products.find((x) => x.name.toLowerCase() === presetName.toLowerCase());
      if (p) {
        acc.productId = p.id;
        acc.unit = p.unit;
        acc.price = String(num(p.price));
      }
    }
    patchItem(itemId, (it) => ({ ...it, accessories: [...it.accessories, acc] }));
  };
  const setAccessory = (itemId: string, accId: string, key: keyof AccForm) => (value: string) =>
    patchItem(itemId, (it) => ({ ...it, accessories: it.accessories.map((a) => (a.id === accId ? { ...a, [key]: value } : a)) }));
  const removeAccessory = (itemId: string, accId: string) => patchItem(itemId, (it) => ({ ...it, accessories: it.accessories.filter((a) => a.id !== accId) }));
  const pickAccessoryProduct = (itemId: string, accId: string, productId: string) => {
    const p = productId ? products.find((x) => x.id === productId) : null;
    patchItem(itemId, (it) => ({
      ...it,
      accessories: it.accessories.map((a) =>
        a.id !== accId ? a : p ? { ...a, productId, name: p.name, unit: p.unit, price: String(num(p.price)), qty: a.qty && num(a.qty) ? a.qty : '1' } : { ...a, productId: '', name: '', unit: '', price: '0' },
      ),
    }));
  };

  const accessoryProducts = useMemo(() => products.filter((p) => p.isAccessory), [products]);
  const productOptions = useMemo(
    () => [{ value: '', label: 'Custom item…' }, ...products.map((p) => ({ value: p.id, label: `${p.isAccessory ? '🎁 ' : ''}${p.name} (${p.stock} ${p.unit})` }))],
    [products],
  );
  // `<optgroup>` labels are not options; the accessory products come first as in the original.
  const accOptions = useMemo(
    () => [
      { value: '', label: 'Custom accessory…' },
      ...accessoryProducts.map((p) => ({ value: p.id, label: `🎁 ${p.name} (${p.stock} ${p.unit})` })),
      ...products.filter((p) => !p.isAccessory).map((p) => ({ value: p.id, label: `${p.name} (${p.stock} ${p.unit})` })),
    ],
    [products, accessoryProducts],
  );
  const customerOptions = useMemo(
    () => [{ value: '', label: '— Walk-in customer —' }, ...customers.map((c) => ({ value: c.id, label: `${c.name}${c.phone ? ` · ${c.phone}` : ''}` }))],
    [customers],
  );

  const handleQuickAdd = (data: CustomerInput) => {
    const c = addCustomer(data);
    setCustomerId(c.id);
    setQuickAddOpen(false);
    toast.success(`Customer "${data.name}" added`);
  };

  // ---- submit ----
  const validate = () => {
    const errs: { items?: string } = {};
    if (cleanItems.length === 0) errs.items = 'Add at least one item with a name.';
    for (const it of cleanItems) {
      if (num(it.qty) <= 0) { errs.items = 'Every item needs a quantity greater than 0.'; break; }
      if (num(it.price) < 0) { errs.items = 'Prices cannot be negative.'; break; }
      if (num(it.itemDiscount) < 0) { errs.items = 'Item discount cannot be negative.'; break; }
      if (num(it.itemDiscount) > itemGross(it)) { errs.items = `Discount on "${it.name}" cannot exceed its amount.`; break; }
      for (const a of it.accessories) {
        if (num(a.qty) < 0) { errs.items = 'Accessory quantity cannot be negative.'; break; }
        if (num(a.price) < 0) { errs.items = 'Accessory price cannot be negative.'; break; }
        if ((a.name || '').trim() === '' && a.productId) { errs.items = 'Accessory needs a name.'; break; }
      }
      if (errs.items) break;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const customer = customers.find((c) => c.id === customerId);
    const customerName = customer
      ? customer.name
      : walkInName.trim() || (editing?.customerName && !editing?.customerId ? editing.customerName : 'Walk-in Customer');
    const payload = {
      invoiceNo: invoiceNo.trim(),
      date,
      dueDate,
      customerId: customer ? customer.id : null,
      customerName,
      customerPhone: customer ? customer.phone : walkInPhone.trim(),
      customerAddress: customer ? [customer.address, customer.city, customer.state, customer.pincode].filter(Boolean).join(', ') : walkInAddress.trim(),
      customerGstin: (customer?.gstin || customerGstin || '').trim(),
      items: cleanItems.map((it) => ({
        id: it.id,
        productId: it.productId || null,
        name: it.name.trim(),
        unit: it.unit,
        qty: num(it.qty),
        price: round2(num(it.price)),
        itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
        accessories: it.accessories
          .filter((a) => (a.name || '').trim() !== '')
          .map((a) => ({ id: a.id, productId: a.productId || null, name: a.name.trim(), unit: a.unit || '', qty: num(a.qty), price: round2(num(a.price)) })),
      })),
      discountType,
      discountValue: num(discountValue),
      taxRate: num(taxRate),
      shipping: num(shipping),
      roundOff,
      paymentMethod,
      amountPaid: round2(effectivePaid),
      notes: notes.trim(),
      terms: terms.trim(),
    };
    const newId = saveBill(payload, editing ? editing.id : null);
    if (stockWarnings.length) toast.info('Saved, but some items exceeded available stock.');
    toast.success(editing ? 'Bill updated' : `Bill ${invoiceNo || ''} created`.trim());
    go(`/bills/${newId}`);
  };

  const resetForm = () => {
    setCustomerId('');
    setWalkInName('');
    setWalkInPhone('');
    setWalkInAddress('');
    setCustomerGstin('');
    setInvoiceNo(nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1));
    setDate(todayISO());
    setDueDate('');
    setItems([emptyItem()]);
    setDiscountType('flat');
    setDiscountValue('0');
    setTaxRate(String(settings.taxRate ?? 0));
    setShipping('0');
    setRoundOff(false);
    setPaymentMethod('Cash');
    setAmountPaid('');
    setPaidTouched(false);
    setNotes('');
    setTerms('');
    setErrors({});
  };

  const selected = customerId ? customers.find((x) => x.id === customerId) : null;
  const muted = { color: t.textMuted };
  const summaryRow = (label: string, value: string, extra?: object, textStyle?: object) => (
    <View key={label} style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }, extra]}>
      <Text style={[font(BASE), { color: t.text }, textStyle]}>{label}</Text>
      <Text style={[font(BASE), { color: t.text, fontVariant: ['tabular-nums'] }, textStyle]}>{value}</Text>
    </View>
  );

  return (
    <Shell
      overlay={
        quickAddOpen ? (
          <Modal title="Add customer" onClose={() => setQuickAddOpen(false)} size="lg">
            <CustomerForm existing={customers} onSubmit={handleQuickAdd} onCancel={() => setQuickAddOpen(false)} />
          </Modal>
        ) : null
      }
    >
      <PageHeader
        title={editing ? `Edit ${editing.invoiceNo}` : 'New Bill'}
        subtitle="Create a grocery invoice — pick a customer, add items + extra accessories, take payment."
        icon="🧾"
        actions={editing ? <Btn label="← Back" variant="ghost" hero onPress={() => go(`/bills/${editing.id}`)} /> : undefined}
      />

      {/* `.billing-layout`: one column at <= 1100 px, gap 18 */}
      <View style={{ rowGap: 18 }}>
        <Card>
          <CardHead title="👤 Customer" />
          <View style={{ rowGap: 14 }}>
            <Field label="Customer">
              {/* `.input-row`: flex, gap 8, stretch; the select grows */}
              <View style={{ flexDirection: 'row', columnGap: 8, alignItems: 'stretch' }}>
                <Select value={customerId} options={customerOptions} onChange={setCustomerId} style={{ flex: 1 }} />
                <Btn label="+ New" variant="ghost" size="sm" onPress={() => setQuickAddOpen(true)} />
              </View>
            </Field>
            {!customerId ? (
              <>
                <Field label="Name">
                  <Input value={walkInName} onChangeText={setWalkInName} placeholder="Walk-in Customer" />
                </Field>
                <Field label="Phone">
                  <Input value={walkInPhone} onChangeText={setWalkInPhone} placeholder="Optional" keyboardType="phone-pad" />
                </Field>
                <Field label="Address">
                  <Input value={walkInAddress} onChangeText={setWalkInAddress} placeholder="Optional" />
                </Field>
                <Field label="Customer GSTIN">
                  <Input value={customerGstin} onChangeText={setCustomerGstin} placeholder="Optional" />
                </Field>
              </>
            ) : null}
            {selected ? (
              <View style={{ backgroundColor: t.surface2, borderWidth: 1, borderColor: t.border, borderRadius: R.sm, paddingVertical: 10, paddingHorizontal: 12 }}>
                <Text style={[font(BASE), { color: t.text }]}>
                  <Text style={{ fontWeight: '700' }}>{selected.name}</Text>
                  {selected.phone ? <Text style={muted}>{` · ${selected.phone}`}</Text> : null}
                </Text>
                <Text style={[SMALL, muted]}>
                  {[selected.address, selected.city, selected.state, selected.pincode].filter(Boolean).join(', ') || 'No address on file'}
                </Text>
                {selected.gstin ? <Text style={[SMALL, muted]}>{`GSTIN: ${selected.gstin}`}</Text> : null}
              </View>
            ) : null}
          </View>
        </Card>

        <Card>
          <CardHead title="🧾 Invoice details" />
          <View style={{ rowGap: 14 }}>
            <Field label="Invoice no.">
              <Input value={invoiceNo} onChangeText={setInvoiceNo} placeholder="Auto" />
            </Field>
            <Field label="Date">
              <Input value={date} onChangeText={setDate} placeholder="yyyy-mm-dd" keyboardType="numeric" />
            </Field>
            <Field label="Due date">
              <Input value={dueDate} onChangeText={setDueDate} placeholder="yyyy-mm-dd" keyboardType="numeric" />
            </Field>
            <Field label="Payment method">
              <Select value={paymentMethod} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))} onChange={setPaymentMethod} />
            </Field>
          </View>
        </Card>

        <Card>
          <CardHead title="🛒 Items & extra accessories" right={<Btn label="+ Add item" variant="primary" size="sm" onPress={addItem} />} />
          {errors.items ? (
            <View style={{ backgroundColor: t.dangerLight, paddingVertical: 9, paddingHorizontal: 12, borderRadius: R.sm, marginBottom: 12 }}>
              <Text style={[SMALL, { color: t.danger }]}>{errors.items}</Text>
            </View>
          ) : null}

          {/* `.items-head { display: none }` at <= 720 px */}
          <View style={{ rowGap: 10 }}>
            {items.map((it) => {
              const prod = it.productId ? products.find((p) => p.id === it.productId) : null;
              const gross = itemGross(it);
              const disc = itemDiscount(it);
              const accTotal = accessoryTotal(it);
              const total = lineTotal(it);
              return (
                <View key={it.id} style={{ borderWidth: 1, borderColor: t.border, borderRadius: R.sm, padding: 10, rowGap: 8 }}>
                  <View style={{ rowGap: 5 }}>
                    <Select value={it.productId} options={productOptions} onChange={(v) => pickProduct(it.id, v)} label="Pick product" />
                    <Input value={it.name} onChangeText={setItem(it.id, 'name')} placeholder="Item name" label="Item name" style={{ fontWeight: '500' }} />
                    {prod && num(it.qty) > num(prod.stock) ? <Text style={[SMALL, { color: t.warn }]}>{`only ${prod.stock} ${prod.unit} in stock`}</Text> : null}

                    <View style={{ marginTop: 6, paddingVertical: 9, paddingHorizontal: 10, backgroundColor: t.surface2, borderWidth: 1, borderStyle: 'dashed', borderColor: t.borderStrong, borderRadius: R.sm, rowGap: 7 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 }}>
                        <Text style={[font(11, 700, 1.5, { em: 0.04, upper: true }), { color: t.accent }]}>🎁 Extra accessories</Text>
                        {accTotal > 0 ? <Text style={[SMALL, muted]}>{`+${money(accTotal, sym)}`}</Text> : null}
                      </View>
                      {it.accessories.map((a) => {
                        const accProd = a.productId ? products.find((p) => p.id === a.productId) : null;
                        return (
                          <View key={a.id} style={{ padding: 7, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: R.sm, rowGap: 6 }}>
                            <Select value={a.productId} options={accOptions} onChange={(v) => pickAccessoryProduct(it.id, a.id, v)} label="Pick accessory" />
                            <Input value={a.name} onChangeText={setAccessory(it.id, a.id, 'name')} placeholder="Accessory name" label="Accessory name" />
                            <Row2>
                              <Input value={a.unit} onChangeText={setAccessory(it.id, a.id, 'unit')} placeholder="unit" label="Accessory unit" style={HALF} />
                              <Input value={a.qty} onChangeText={setAccessory(it.id, a.id, 'qty')} label="Accessory qty" keyboardType="numeric" textAlign="center" style={HALF} />
                              <Input value={a.price} onChangeText={setAccessory(it.id, a.id, 'price')} label="Accessory price" keyboardType="decimal-pad" textAlign="right" style={HALF} />
                              <View style={[HALF, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                                <Text style={[font(12.5, 600), { color: t.text }]}>{money(round2(num(a.qty) * num(a.price)), sym)}</Text>
                                <IconBtn glyph="✕" label="Remove accessory" onPress={() => removeAccessory(it.id, a.id)} />
                              </View>
                            </Row2>
                            {accProd && num(a.qty) > num(accProd.stock) ? <Text style={[SMALL, { color: t.warn }]}>{`only ${accProd.stock} ${accProd.unit} in stock`}</Text> : null}
                          </View>
                        );
                      })}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <Btn label="+ Add accessory" variant="ghost" size="xs" onPress={() => addAccessory(it.id)} />
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                          {ACCESSORY_PRESETS.map((name) => (
                            <Pressable
                              key={name}
                              accessibilityRole="button"
                              accessibilityLabel={`+ ${name}`}
                              onPress={() => addAccessory(it.id, name)}
                              style={{ borderWidth: 1, borderColor: t.borderStrong, backgroundColor: t.surface, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 9 }}
                            >
                              <Text style={[font(11, 500, 'normal'), { color: t.text }]}>{`+ ${name}`}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    </View>
                  </View>

                  <Row2>
                    <Input value={it.unit} onChangeText={setItem(it.id, 'unit')} placeholder="unit" label="Unit" style={HALF} />
                    {/* `.qty-stepper`: the buttons 30 wide, the input between them without side borders */}
                    <View style={[HALF, { flexDirection: 'row', alignItems: 'stretch' }]}>
                      <Pressable accessibilityRole="button" accessibilityLabel="Decrease qty" onPress={() => adjustQty(it.id, -1)} style={{ width: 30, borderWidth: 1, borderColor: t.borderStrong, backgroundColor: t.surface2, borderTopLeftRadius: R.sm, borderBottomLeftRadius: R.sm, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={[font(16, 400, 'normal'), { color: t.text }]}>−</Text>
                      </Pressable>
                      <Input value={it.qty} onChangeText={setItem(it.id, 'qty')} label="Quantity" keyboardType="numeric" textAlign="center" style={{ flex: 1, borderRadius: 0, borderLeftWidth: 0, borderRightWidth: 0 }} />
                      <Pressable accessibilityRole="button" accessibilityLabel="Increase qty" onPress={() => adjustQty(it.id, +1)} style={{ width: 30, borderWidth: 1, borderColor: t.borderStrong, backgroundColor: t.surface2, borderTopRightRadius: R.sm, borderBottomRightRadius: R.sm, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={[font(16, 400, 'normal'), { color: t.text }]}>+</Text>
                      </Pressable>
                    </View>
                    <Input value={it.price} onChangeText={setItem(it.id, 'price')} label="Price" keyboardType="decimal-pad" style={HALF} />
                    <Input value={it.itemDiscount} onChangeText={setItem(it.id, 'itemDiscount')} label="Item discount" keyboardType="decimal-pad" style={HALF} />
                    <View style={[HALF, { justifyContent: 'center' }]}>
                      <Text style={[STRONG, { color: t.text, fontVariant: ['tabular-nums'] }]}>{money(total, sym)}</Text>
                      {disc > 0 || accTotal > 0 ? (
                        <Text style={[font(10.5, 400, 1.4), muted, { marginTop: 2 }]}>
                          {`${money(gross, sym)}${disc > 0 ? ` − ${money(disc, sym)}` : ''}${accTotal > 0 ? ` + ${money(accTotal, sym)}` : ''}`}
                        </Text>
                      ) : null}
                    </View>
                    <View style={HALF}>
                      <IconBtn glyph="🗑️" label="Remove item" onPress={() => removeItem(it.id)} />
                    </View>
                  </Row2>
                </View>
              );
            })}
          </View>

          {stockWarnings.length > 0 ? (
            <View style={{ marginTop: 12, backgroundColor: t.warnLight, borderRadius: R.sm, paddingVertical: 10, paddingHorizontal: 12 }}>
              <Text style={[font(12.5, 700), { color: t.warn }]}>⚠️ Stock check:</Text>
              <View style={{ marginVertical: 6, paddingLeft: 18 }}>
                {stockWarnings.map((w, i) => (
                  <Text key={i} style={[font(12.5), { color: t.warn }]}>{`• ${w}`}</Text>
                ))}
              </View>
              <Text style={[SMALL, muted]}>You can still save — stock will go negative.</Text>
            </View>
          ) : null}
        </Card>

        <Card>
          <CardHead title="📝 Notes & terms" />
          <View style={{ rowGap: 14 }}>
            <Field label="Notes for this bill">
              <Input value={notes} onChangeText={setNotes} placeholder="Any note for this bill…" multilineRows={3} />
            </Field>
            <Field label="Payment terms">
              <Input value={terms} onChangeText={setTerms} placeholder="e.g. Payment due within 7 days. No returns after 3 days." multilineRows={3} />
            </Field>
          </View>
        </Card>

        <Card>
          <CardHead title="💰 Summary" />
          <View style={{ rowGap: 14 }}>
            <Field label="Discount">
              <View style={{ flexDirection: 'row', columnGap: 8, alignItems: 'stretch' }}>
                <Input value={discountValue} onChangeText={setDiscountValue} keyboardType="decimal-pad" style={{ flex: 1 }} />
                <Select value={discountType} options={[{ value: 'flat', label: sym }, { value: 'percent', label: '%' }]} onChange={setDiscountType} style={{ width: 90 }} />
              </View>
            </Field>
            <Field label="Tax rate %">
              <Input value={taxRate} onChangeText={setTaxRate} keyboardType="decimal-pad" />
            </Field>
            <Field label={`Shipping / charges ${sym}`}>
              <Input value={shipping} onChangeText={setShipping} keyboardType="decimal-pad" />
            </Field>
            <Checkbox checked={roundOff} onChange={setRoundOff} label={`Round off total to nearest ${sym}1`} />
          </View>

          <View style={{ marginTop: 14, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: t.borderStrong, paddingTop: 10 }}>
            {summaryRow('Subtotal', money(totals.subtotal, sym))}
            {totals.itemDiscountTotal > 0 ? summaryRow('Item discounts', `− ${money(totals.itemDiscountTotal, sym)}`) : null}
            {summaryRow('Discount', `− ${money(totals.discountAmount, sym)}`)}
            {summaryRow(`Tax${num(taxRate) ? ` (${num(taxRate)}%)` : ''}`, `+ ${money(totals.taxAmount, sym)}`)}
            {summaryRow('Shipping', `+ ${money(num(shipping), sym)}`)}
            {roundOff
              ? summaryRow('Round off', `${totals.roundOffAmount >= 0 ? '+' : '−'} ${money(Math.abs(totals.roundOffAmount), sym)}`, undefined, { color: t.textMuted, fontSize: 12.5 })
              : null}
            {summaryRow('Total', money(totals.total, sym), { borderTopWidth: 1, borderTopColor: t.border, marginTop: 4, paddingTop: 9 }, { fontSize: 15, fontWeight: '700' })}
          </View>

          <View style={{ marginTop: 14, rowGap: 14 }}>
            <Field label={`Amount paid ${sym}`}>
              <Input
                value={paidTouched ? amountPaid : String(round2(totals.total))}
                onChangeText={(v) => {
                  setPaidTouched(true);
                  setAmountPaid(v);
                }}
                keyboardType="decimal-pad"
              />
            </Field>
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                <Text style={[font(BASE), muted]}>Balance due</Text>
                <Text style={[font(BASE, 700), { color: balance > 0 ? t.danger : t.success }]}>{money(balance, sym)}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                <Text style={[font(BASE), muted]}>Status</Text>
                <Badge tone={payStatus === 'paid' ? 'green' : payStatus === 'partial' ? 'amber' : 'rose'}>
                  {payStatus === 'paid' ? 'Paid' : payStatus === 'partial' ? 'Partial' : 'Unpaid'}
                </Badge>
              </View>
            </View>
          </View>

          {/* `.billing-actions`: a column with gap 8, margin-top 14; `.btn-block` is full width */}
          <View style={{ marginTop: 14, rowGap: 8 }}>
            <Btn label={editing ? '💾 Save changes' : '💾 Save bill'} variant="primary" size="lg" onPress={handleSave} />
            {!editing ? <Btn label="Reset" variant="ghost" onPress={resetForm} /> : null}
          </View>
        </Card>
      </View>
    </Shell>
  );
}
