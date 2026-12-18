
export function filterTransactionsByDate(transactions, startDate, endDate) {
  return transactions.filter((transaction) => {
    const date = transaction.date;

    if (startDate && date < startDate) return false;
    if (endDate && date > endDate) return false;

    return true;
  });
}

export function calculateFinancialReport(transactions) {
  const totalIncome = transactions
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalExpenses = transactions
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const balance = totalIncome - totalExpenses;

  const savingsRate =
    totalIncome > 0 ? (balance / totalIncome) * 100 : 0;

  const expenseRatio =
    totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;

  const categoryTotals = {};

  transactions
    .filter((item) => item.type === 'expense')
    .forEach((item) => {
      categoryTotals[item.category] =
        (categoryTotals[item.category] || 0) + Number(item.amount);
    });

  const categories = Object.entries(categoryTotals)
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  const monthlyTotals = {};

  transactions.forEach((item) => {
    const month = item.date.slice(0, 7);

    if (!monthlyTotals[month]) {
      monthlyTotals[month] = {
        month,
        income: 0,
        expenses: 0
      };
    }

    if (item.type === 'income') {
      monthlyTotals[month].income += Number(item.amount);
    } else {
      monthlyTotals[month].expenses += Number(item.amount);
    }
  });

  const monthly = Object.values(monthlyTotals)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((item) => ({
      ...item,
      balance: item.income - item.expenses
    }));

  return {
    totalIncome,
    totalExpenses,
    balance,
    savingsRate,
    expenseRatio,
    categories,
    highestSpendingCategory: categories[0] || null,
    lowestSpendingCategory: categories.at(-1) || null,
    monthly,
    transactionCount: transactions.length
  };
}

export function formatReportCurrency(amount) {
  return `₹${Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`;
}
