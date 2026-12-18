// Port of src/pages/Settings.jsx. `.page-container`, `.page-header`, `.card`, `.backup-preview`, `.error-message` and `.success-message` have
// no rule in index.css: block flow with user-agent sizes (h1 2em, h2 1.5em, h3 1.17em, p 16px) and user-agent buttons.
// /settings is not a registered state (PREREG: 422 dp wide at this width). Downloading goes to the share sheet; choosing a backup file needs
// a file picker, which this port does not have without a new package (PORT-LOG gaps): restore is reachable only through `parseBackup`.
import { useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { Shell } from '../components/Shell';
import { PlainButton } from '../components/ui';
import { useStore } from '../lib/store';
import { createBackup } from '../utils/backupUtils';

interface Backup {
  createdAt: string;
  collections: { transactions: unknown[]; budgets: unknown[]; goals: unknown[]; payments: unknown[]; categories: unknown[] };
}
import { font } from '../theme';

export default function SettingsPage() {
  const { transactions, budgets, goals, payments, categories, setTransactions, setBudgets, setGoals, setPayments, setCategories } = useStore();
  const [selectedBackup, setSelectedBackup] = useState<Backup | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const exportBackup = () => {
    try {
      const backup = createBackup({ transactions, budgets, goals, payments, categories });
      Share.share({ title: `expenseflow-backup-${new Date().toISOString().slice(0, 10)}.json`, message: JSON.stringify(backup, null, 2) }).catch(() => undefined);
      setError('');
      setSuccess('Your backup has been downloaded successfully.');
    } catch (backupError) {
      setError('Could not create the backup file.');
      setSuccess('');
      console.error(backupError);
    }
  };

  const chooseFile = () => Alert.alert('Restore Data', 'Choosing a file is not available in this port.');

  const restoreBackup = () => {
    if (!selectedBackup) {
      setError('Please select and validate a backup first.');
      return;
    }
    Alert.alert('Restoring this backup will replace all current ExpenseFlow data. Continue?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'OK',
        onPress: () => {
          const data = selectedBackup.collections;
          setTransactions(data.transactions as never);
          setBudgets(data.budgets as never);
          setGoals(data.goals as never);
          setPayments(data.payments as never);
          setCategories(data.categories as never);
          setSelectedBackup(null);
          setError('');
          setSuccess('Your ExpenseFlow data has been restored successfully.');
        },
      },
    ]);
  };

  const clearSelection = () => {
    setSelectedBackup(null);
    setError('');
    setSuccess('');
  };

  return (
    <Shell>
      <View>
        <Text accessibilityRole="header" style={font(32, 700)}>Settings</Text>
        <Text style={font(16, 400)}>Manage your ExpenseFlow data and backups.</Text>
      </View>

      <View>
        <Text accessibilityRole="header" style={font(24, 700)}>Data Backup</Text>
        <Text style={font(16, 400)}>Download a backup containing all your transactions, budgets, savings goals, recurring payments and categories.</Text>
        <PlainButton label="Download Backup" onPress={exportBackup} />
      </View>

      <View>
        <Text accessibilityRole="header" style={font(24, 700)}>Restore Data</Text>
        <Text style={font(16, 400)}>Select a previously downloaded ExpenseFlow JSON backup. Its contents will be validated before restoration.</Text>
        {/* <input type="file">: Chrome draws a "Choose File" button and "No file chosen" */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <PlainButton label="Choose File" onPress={chooseFile} />
          <Text style={font(16, 400)}>No file chosen</Text>
        </View>
        {selectedBackup ? (
          <View>
            <Text accessibilityRole="header" style={font(18.72, 700)}>Backup Preview</Text>
            <Text style={font(16, 400)}>Created: {new Date(selectedBackup.createdAt).toLocaleString()}</Text>
            <Text style={font(16, 400)}>Transactions: {selectedBackup.collections.transactions.length}</Text>
            <Text style={font(16, 400)}>Budgets: {selectedBackup.collections.budgets.length}</Text>
            <Text style={font(16, 400)}>Savings Goals: {selectedBackup.collections.goals.length}</Text>
            <Text style={font(16, 400)}>Recurring Payments: {selectedBackup.collections.payments.length}</Text>
            <Text style={font(16, 400)}>Categories: {selectedBackup.collections.categories.length}</Text>
            <Text style={font(16, 400)}>
              <Text style={font(16, 700)}>Warning:</Text> Restoring will replace your current data with the selected backup.
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <PlainButton label="Restore Backup" onPress={restoreBackup} />
              <PlainButton label="Cancel" onPress={clearSelection} />
            </View>
          </View>
        ) : null}
        {error ? <Text accessibilityRole="alert" style={font(16, 400)}>{error}</Text> : null}
        {success ? <Text accessibilityRole="summary" style={font(16, 400)}>{success}</Text> : null}
      </View>
    </Shell>
  );
}
