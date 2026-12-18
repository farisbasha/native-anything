import type { Activity, Identity, User } from '../model';

function invalid(): never {
  throw new Error('invalidResponse');
}
function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}
export function pathId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) return invalid();
  return value;
}
function timestamp(value: unknown): string {
  const text = string(value);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(text) ||
    !Number.isFinite(Date.parse(text))
  )
    return invalid();
  return text;
}
export function identity(value: unknown): Identity {
  const obj = record(value);
  if (obj.role !== 'admin' && obj.role !== 'viewer') return invalid();
  return { id: pathId(obj.id), name: string(obj.name), email: string(obj.email), role: obj.role };
}
export function user(value: unknown): User {
  const obj = record(value);
  if (obj.status !== 'active' && obj.status !== 'inactive') return invalid();
  return { ...identity(obj), status: obj.status, createdAt: timestamp(obj.createdAt) };
}
export function activity(value: unknown): Activity {
  const obj = record(value);
  if (obj.action !== 'created' && obj.action !== 'updated' && obj.action !== 'deleted')
    return invalid();
  return {
    id: pathId(obj.id),
    action: obj.action,
    subject: string(obj.subject),
    at: timestamp(obj.at),
  };
}
export function collection<T extends { id: string }>(
  value: unknown,
  decode: (value: unknown) => T,
): T[] {
  if (!Array.isArray(value)) return invalid();
  const result = value.map(decode);
  if (new Set(result.map((item) => item.id)).size !== result.length) return invalid();
  return result;
}
export function csrf(value: unknown): string {
  const token = record(value).token;
  if (typeof token !== 'string' || !/^[\x21-\x7E]{1,4096}$/.test(token)) return invalid();
  return token;
}
