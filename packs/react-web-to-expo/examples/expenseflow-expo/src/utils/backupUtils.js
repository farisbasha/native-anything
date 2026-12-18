
export const BACKUP_VERSION = 1;

export const BACKUP_COLLECTIONS = [
  'transactions',
  'budgets',
  'goals',
  'payments',
  'categories'
];

const REQUIRED_FIELDS = {
  transactions: ['id', 'title', 'category', 'date', 'amount', 'type'],
  budgets: ['id', 'category', 'limit'],
  goals: ['id', 'name', 'target', 'saved'],
  payments: ['id', 'title', 'category', 'amount', 'frequency'],
  categories: ['id', 'name', 'type']
};

export function createBackup(data) {
  const collections = {};

 BACKUP_COLLECTIONS.forEach((key) => {
  collections[key] = data[key].map((record) => ({
    ...record
  }));
});

  return {
    application: 'ExpenseFlow',
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    collections
  };
}

export function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    return { valid: false, error: 'Backup must be a valid JSON object.' };
  }

  if (backup.application !== 'ExpenseFlow') {
    return { valid: false, error: 'This file is not an ExpenseFlow backup.' };
  }

  if (backup.version !== BACKUP_VERSION) {
    return { valid: false, error: 'Unsupported backup version.' };
  }

  if (
    !backup.collections ||
    typeof backup.collections !== 'object' ||
    Array.isArray(backup.collections)
  ) {
    return { valid: false, error: 'Backup collections are missing.' };
  }

  for (const collection of BACKUP_COLLECTIONS) {
    const records = backup.collections[collection];

    if (!Array.isArray(records)) {
      return {
        valid: false,
        error: `Invalid or missing ${collection} collection.`
      };
    }

    for (const record of records) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        return {
          valid: false,
          error: `Invalid record in ${collection}.`
        };
      }

      const missingField = REQUIRED_FIELDS[collection].find(
        (field) => !(field in record)
      );

      if (missingField) {
        return {
          valid: false,
          error: `A ${collection} record is missing ${missingField}.`
        };
      }
    }
  }

  return { valid: true, error: '' };
}

export function parseBackup(jsonText) {
  let backup;

  try {
    backup = JSON.parse(jsonText);
  } catch {
    return {
      valid: false,
      error: 'The selected file contains invalid JSON.',
      data: null
    };
  }

  const result = validateBackup(backup);

  return {
    ...result,
    data: result.valid ? backup : null
  };
}
