// Ports of src/components/CustomerForm.jsx and ProductForm.jsx. Validation is the original's, on the same event (submit,
// then on every change once submitted: form.09). `.form-grid` is one column at <= 720 px, gap 14.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '../store';
import { BASE, font } from '../theme';
import type { Customer, Product } from '../types';
import type { CustomerInput, ProductInput } from '../store';
import { Btn, Checkbox, Field, Input, LABEL, ReqLabel } from './ui';
import { useMeasure, keyOf } from './measure';

type CustomerValues = Record<'name' | 'phone' | 'email' | 'address' | 'city' | 'state' | 'pincode' | 'gstin' | 'notes', string>;
const EMPTY_CUSTOMER: CustomerValues = { name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', gstin: '', notes: '' };

export function validateCustomer(values: CustomerValues, existing: Customer[] = [], selfId: string | null = null) {
  const errors: Partial<Record<keyof CustomerValues, string>> = {};
  if (!values.name || !values.name.trim()) errors.name = 'Name is required';
  else if (values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';

  if (values.phone) {
    const digits = values.phone.replace(/[\s\-()]/g, '');
    if (!/^\+?\d{7,15}$/.test(digits)) errors.phone = 'Enter a valid phone number (7–15 digits)';
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (values.pincode && !/^\d{4,10}$/.test(values.pincode.trim())) {
    errors.pincode = 'Enter a valid pincode / ZIP';
  }
  if (values.phone) {
    const digits = values.phone.replace(/[\s\-()]/g, '');
    const clash = existing.find((c) => c.id !== selfId && c.phone && c.phone.replace(/[\s\-()]/g, '') === digits);
    if (clash) errors.phone = `Phone already used by "${clash.name}"`;
  }
  return errors;
}

/** `.form-actions`: flex, justify-content flex-end, gap 10, margin-top 4. */
function FormActions({ onCancel, submitLabel, onSubmit }: { onCancel?: () => void; submitLabel: string; onSubmit: () => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', columnGap: 10, marginTop: 4 }}>
      {onCancel ? <Btn label="Cancel" variant="ghost" onPress={onCancel} /> : null}
      <Btn label={submitLabel} variant="primary" onPress={onSubmit} />
    </View>
  );
}

export function CustomerForm({
  initial = null,
  existing = [],
  onSubmit,
  onCancel,
  submitLabel,
}: {
  initial?: Customer | null;
  existing?: Customer[];
  onSubmit: (data: CustomerInput) => void;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const [values, setValues] = useState<CustomerValues>({ ...EMPTY_CUSTOMER, ...(initial || {}) });
  const [errors, setErrors] = useState<ReturnType<typeof validateCustomer>>({});
  const [touched, setTouched] = useState(false);

  const set = (key: keyof CustomerValues) => (v: string) => {
    setValues((s) => ({ ...s, [key]: v }));
    if (touched) setErrors(validateCustomer({ ...values, [key]: v }, existing, initial?.id));
  };

  const handleSubmit = () => {
    setTouched(true);
    const errs = validateCustomer(values, existing, initial?.id);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      address: values.address.trim(),
      city: values.city.trim(),
      state: values.state.trim(),
      pincode: values.pincode.trim(),
      gstin: values.gstin.trim().toUpperCase(),
      notes: values.notes.trim(),
    });
  };

  return (
    <View style={{ rowGap: 14 }}>
      <Field label={<ReqLabel text="Full name" />} error={errors.name}>
        <Input value={values.name} onChangeText={set('name')} placeholder="e.g. Ananya Sharma" autoFocus />
      </Field>
      <Field label="Phone" error={errors.phone}>
        <Input value={values.phone} onChangeText={set('phone')} placeholder="+91 98xxx xxxxx" keyboardType="phone-pad" />
      </Field>
      <Field label="Email" error={errors.email}>
        <Input value={values.email} onChangeText={set('email')} placeholder="name@example.com" keyboardType="email-address" />
      </Field>
      <Field label="Address">
        <Input value={values.address} onChangeText={set('address')} placeholder="House / street / area" />
      </Field>
      <Field label="City">
        <Input value={values.city} onChangeText={set('city')} />
      </Field>
      <Field label="State">
        <Input value={values.state} onChangeText={set('state')} />
      </Field>
      <Field label="Pincode / ZIP" error={errors.pincode}>
        <Input value={values.pincode} onChangeText={set('pincode')} keyboardType="numeric" />
      </Field>
      <Field label={<ReqLabel text="GSTIN" extra="optional" />}>
        <Input value={values.gstin} onChangeText={set('gstin')} placeholder="Tax id" upper />
      </Field>
      <Field label="Notes">
        <Input value={values.notes} onChangeText={set('notes')} placeholder="Any preferences, reminders…" multilineRows={2} />
      </Field>
      <FormActions onCancel={onCancel} onSubmit={handleSubmit} submitLabel={submitLabel || (initial ? 'Save changes' : 'Add customer')} />
    </View>
  );
}

type ProductValues = {
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: string;
  cost: string;
  stock: string;
  lowStock: string;
  isAccessory: boolean;
};

export function validateProduct(values: ProductValues) {
  const errors: Partial<Record<keyof ProductValues, string>> = {};
  if (!values.name || !values.name.trim()) errors.name = 'Product name is required';
  const price = Number(values.price);
  if (values.price === '' || values.price == null || Number.isNaN(price) || price < 0) errors.price = 'Enter a valid price (≥ 0)';
  const stock = Number(values.stock);
  if (values.stock === '' || values.stock == null || Number.isNaN(stock) || stock < 0) errors.stock = 'Enter valid stock (≥ 0)';
  if (values.cost !== '' && values.cost != null && (Number.isNaN(Number(values.cost)) || Number(values.cost) < 0)) errors.cost = 'Enter valid cost (≥ 0)';
  if (values.lowStock !== '' && values.lowStock != null && (Number.isNaN(Number(values.lowStock)) || Number(values.lowStock) < 0))
    errors.lowStock = 'Enter valid threshold (≥ 0)';
  return errors;
}

const ACCESSORY_LABEL = '🎁 Accessory item — can be added as an extra on any bill item';
const CHECKBOX_TEXT = font(BASE);

export function ProductForm({
  initial = null,
  onSubmit,
  onCancel,
  submitLabel,
  lowStockDefault = 10,
}: {
  initial?: Product | null;
  onSubmit: (data: ProductInput) => void;
  onCancel?: () => void;
  submitLabel?: string;
  lowStockDefault?: number;
}) {
  const [values, setValues] = useState<ProductValues>(() => ({
    name: initial?.name ?? '',
    sku: initial?.sku ?? '',
    category: initial?.category ?? 'Staples',
    unit: initial?.unit ?? 'pcs',
    price: initial ? String(initial.price ?? '') : '',
    cost: initial ? String(initial.cost ?? '') : '',
    stock: initial ? String(initial.stock ?? '') : '',
    lowStock: String(initial ? (initial.lowStock ?? lowStockDefault) : lowStockDefault),
    isAccessory: initial?.isAccessory ?? false,
  }));
  const [errors, setErrors] = useState<ReturnType<typeof validateProduct>>({});
  const [touched, setTouched] = useState(false);
  const [avail, setAvail] = useState(0);

  // `.checkbox { white-space: nowrap }`: the accessory label is one line, and the one-column grid is as wide as it when
  // that is wider than the dialog body (a grid track's minimum is its min-content); the body then scrolls sideways.
  const items = [{ text: ACCESSORY_LABEL, style: CHECKBOX_TEXT }];
  const { widths, node, ready } = useMeasure(items);
  const labelW = ready ? 13 + 7 + Math.ceil(widths.get(keyOf(items[0])) ?? 0) : 0;
  const gridW = Math.max(avail, labelW);

  const set = (key: keyof ProductValues) => (v: string) => {
    setValues((s) => ({ ...s, [key]: v }));
    if (touched) setErrors(validateProduct({ ...values, [key]: v }));
  };

  const handleSubmit = () => {
    setTouched(true);
    const errs = validateProduct(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      name: values.name.trim(),
      sku: (values.sku || '').trim(),
      category: values.category || 'Other',
      unit: (values.unit || 'pcs').trim(),
      price: Number(values.price) || 0,
      cost: values.cost === '' || values.cost == null ? 0 : Number(values.cost) || 0,
      stock: Number(values.stock) || 0,
      lowStock: values.lowStock === '' || values.lowStock == null ? lowStockDefault : Number(values.lowStock) || 0,
      isAccessory: !!values.isAccessory,
    });
  };

  return (
    <View onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      {node}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={{ width: gridW || undefined, rowGap: 14 }}>
          <Field label={<ReqLabel text="Product name" />} error={errors.name}>
            <Input value={values.name} onChangeText={set('name')} placeholder="e.g. Basmati Rice" autoFocus />
          </Field>
          <Field label="SKU / code">
            <Input value={values.sku} onChangeText={set('sku')} placeholder="STP-RICE-5" />
          </Field>
          <Field label="Category">
            <Input value={values.category} onChangeText={set('category')} placeholder="Staples" />
          </Field>
          <Field label="Unit">
            <Input value={values.unit} onChangeText={set('unit')} placeholder="kg, pcs, ltr, pack…" />
          </Field>
          <Field label={<ReqLabel text="Sale price" />} error={errors.price}>
            <Input value={values.price} onChangeText={set('price')} placeholder="0.00" keyboardType="decimal-pad" />
          </Field>
          <Field label="Cost price" error={errors.cost}>
            <Input value={values.cost} onChangeText={set('cost')} placeholder="0.00" keyboardType="decimal-pad" />
          </Field>
          <Field label={<ReqLabel text="Stock quantity" />} error={errors.stock}>
            <Input value={values.stock} onChangeText={set('stock')} placeholder="0" keyboardType="numeric" />
          </Field>
          <Field label="Low-stock alert at" error={errors.lowStock}>
            <Input value={values.lowStock} onChangeText={set('lowStock')} placeholder={String(lowStockDefault)} keyboardType="numeric" />
          </Field>
          {/* `label.checkbox.span-2` with `style={{ marginTop: 2 }}` */}
          <Checkbox
            checked={values.isAccessory}
            onChange={(v) => setValues((s) => ({ ...s, isAccessory: v }))}
            label={ACCESSORY_LABEL}
            style={{ marginTop: 2 }}
          />
          <FormActions onCancel={onCancel} onSubmit={handleSubmit} submitLabel={submitLabel || (initial ? 'Save changes' : 'Add product')} />
        </View>
      </ScrollView>
    </View>
  );
}

export { LABEL };
