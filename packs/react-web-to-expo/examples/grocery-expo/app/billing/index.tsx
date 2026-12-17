// Route `/billing` (and `/billing?customer=<id>`): src/pages/Billing.jsx (routing.01).
import { useLocalSearchParams } from 'expo-router';
import { BillingScreen } from '../../src/screens/Billing';

export default function NewBill() {
  const { customer } = useLocalSearchParams<{ customer?: string }>();
  return <BillingScreen presetCustomer={customer} />;
}
