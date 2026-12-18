
export function convertTransactionsToCSV(transactions) {
  const headers = [
    'ID',
    'Description',
    'Category',
    'Date',
    'Amount',
    'Type'
  ];

  const escapeCSVValue = (value) => {
    const stringValue = String(value ?? '');
    return `"${stringValue.replace(/"/g, '""')}"`;
  };

  const rows = transactions.map((transaction) => [
    transaction.id,
    transaction.title,
    transaction.category,
    transaction.date,
    transaction.amount,
    transaction.type
  ]);

  return [
    headers.map(escapeCSVValue).join(','),
    ...rows.map((row) => row.map(escapeCSVValue).join(','))
  ].join('\n');
}

export function downloadTransactionsCSV(transactions) {
  if (!transactions || transactions.length === 0) {
    return false;
  }

  const csvContent = convertTransactionsToCSV(transactions);
  const blob = new Blob([csvContent], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `expenseflow-transactions-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);

  return true;
}

export function parseTransactionsCSV(csvText) {
  if (!csvText || !csvText.trim()) {
    throw new Error('The CSV file is empty.');
  }

  const lines = csvText.trim().split(/\r?\n/);

  const expectedHeaders = [
    'ID',
    'Description',
    'Category',
    'Date',
    'Amount',
    'Type'
  ];

  const headers = parseCSVRow(lines[0]);

  const validHeaders = expectedHeaders.every(
    (header, index) => headers[index]?.trim() === header
  );

  if (!validHeaders || headers.length !== expectedHeaders.length) {
    throw new Error('Invalid CSV format. Please use an ExpenseFlow CSV file.');
  }

  const transactions = [];

  for (let index = 1; index < lines.length; index++) {
    if (!lines[index].trim()) continue;

    const values = parseCSVRow(lines[index]);

    if (values.length !== expectedHeaders.length) {
      throw new Error(`Invalid data on row ${index + 1}.`);
    }

    const [id, title, category, date, amount, type] = values;

    if (!title.trim() || !category.trim() || !date.trim()) {
      throw new Error(`Missing required information on row ${index + 1}.`);
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      throw new Error(`Invalid amount on row ${index + 1}.`);
    }

    if (!['income', 'expense'].includes(type)) {
      throw new Error(`Invalid transaction type on row ${index + 1}.`);
    }

    if (
  !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
  Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
  new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
) {
  throw new Error(`Invalid date on row ${index + 1}.`);
}

    transactions.push({
      id: id.trim(),
      title: title.trim(),
      category: category.trim(),
      date: date.trim(),
      amount: Number(amount),
      type
    });
  }

  return transactions;
}

function parseCSVRow(row) {
  const values = [];
  let currentValue = '';
  let insideQuotes = false;

  for (let index = 0; index < row.length; index++) {
    const character = row[index];

    if (character === '"') {
      if (insideQuotes && row[index + 1] === '"') {
        currentValue += '"';
        index++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === ',' && !insideQuotes) {
      values.push(currentValue);
      currentValue = '';
    } else {
      currentValue += character;
    }
  }

  if (insideQuotes) {
    throw new Error('Invalid CSV format: unmatched quotation mark.');
  }

  values.push(currentValue);

  return values;
}
