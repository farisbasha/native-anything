export type SortDirection = 'asc' | 'desc';
export type SortValue = string | number;
export function sortRows<T>(
  rows: readonly T[],
  value: (row: T) => SortValue,
  direction: SortDirection,
  locale: string,
): T[] {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return [...rows].sort((a, b) => {
    const left = value(a),
      right = value(b);
    const result =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : collator.compare(String(left), String(right));
    return direction === 'asc' ? result : -result;
  });
}
export function paginate<T>(rows: readonly T[], page: number, size: number) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Invalid page size');
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pages, Math.max(1, Number.isFinite(page) ? Math.trunc(page) : 1));
  return { pages, current, rows: rows.slice((current - 1) * size, current * size) };
}
export function toggleIds(
  selected: ReadonlySet<string>,
  ids: readonly string[],
  checked: boolean,
): Set<string> {
  const next = new Set(selected);
  for (const id of ids) {
    if (checked) next.add(id);
    else next.delete(id);
  }
  return next;
}
export function selectedRows<T>(
  rows: readonly T[],
  selected: ReadonlySet<string>,
  id: (row: T) => string,
): T[] {
  return rows.filter((row) => selected.has(id(row)));
}
export function matchesText(query: string, ...values: string[]): boolean {
  const needle = query.trim().toLocaleLowerCase();
  return values.some((value) => value.toLocaleLowerCase().includes(needle));
}
export function filterRows<T>(
  rows: readonly T[],
  query: string,
  searchValues: (row: T) => readonly string[],
  filters: readonly { selected: string; value: (row: T) => string }[],
): T[] {
  return rows.filter(
    (row) =>
      matchesText(query, ...searchValues(row)) &&
      filters.every((filter) => filter.selected === 'all' || filter.value(row) === filter.selected),
  );
}
// Quote all cells; neutralize spreadsheet formula prefixes, including leading whitespace/control characters.
function hasFormulaPrefix(text: string): boolean {
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code <= 31 || code === 127 || /\s/u.test(char)) continue;
    return /^[=+\-@\uff1d\uff0b\uff0d\uff20]$/u.test(char);
  }
  return false;
}

export function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && (hasFormulaPrefix(text) || /^[\t\r\n]/.test(text)))
    text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function toCsv<T>(
  rows: readonly T[],
  columns: readonly { label: string; value: (row: T) => string | number }[],
): string {
  return (
    '\ufeff' +
    [
      columns.map((col) => csvCell(col.label)).join(','),
      ...rows.map((row) => columns.map((col) => csvCell(col.value(row))).join(',')),
    ].join('\r\n') +
    '\r\n'
  );
}
