// Route `/billing/:id`: src/pages/Billing.jsx editing a bill (routing.01). The key remounts the form per bill.
import { useLocalSearchParams } from 'expo-router';
import { BillingScreen } from '../../src/screens/Billing';

export default function EditBill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BillingScreen key={id} editId={id} />;
}
