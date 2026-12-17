// Port of src/utils/csv.js. A phone has no download folder: the file content goes to the system share sheet instead
// (React Native's Share, no extra package). The CSV text itself is built exactly as on the web.
import { Share } from 'react-native';

function escapeCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function toCsv(headers: unknown[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) lines.push(row.map(escapeCell).join(','));
  return lines.join('\r\n');
}

export function downloadCsv(filename: string, headers: unknown[], rows: unknown[][]): void {
  const csv = '\uFEFF' + toCsv(headers, rows);
  downloadFile(filename.endsWith('.csv') ? filename : filename + '.csv', csv);
}

export function downloadFile(filename: string, content: string): void {
  Share.share({ title: filename, message: content }).catch(() => {});
}
