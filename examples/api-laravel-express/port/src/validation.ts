import type { Knex } from 'knex';

/**
 * A small port of the parts of Laravel's Validator the app uses, with Laravel's English messages
 * (lang/en/validation.php). Rules are strings (`required`, `max:255`) or objects (`unique(...)`,
 * `regex(...)`, `passwordMin(...)`). Semantics kept from Laravel:
 *  - a rule only runs when the key is present, unless it is implicit (`required*`);
 *  - an empty string only runs implicit rules (ConvertEmptyStringsToNull turns it into null first);
 *  - `sometimes` skips absent keys, `nullable` skips null values;
 *  - every failing rule adds its message (no bail), errors are keyed by attribute in rule order.
 */
export type RuleObject =
  | { kind: 'unique'; table: string; column: string; ignoreId?: number | null }
  | { kind: 'regex'; pattern: RegExp }
  | { kind: 'passwordMin'; min: number };
export type Rule = string | RuleObject;
export type Rules = Record<string, Rule[]>;
export type Errors = Record<string, string[]>;

export const unique = (table: string, column: string, ignoreId?: number | null): RuleObject => ({
  kind: 'unique',
  table,
  column,
  ignoreId,
});
export const regex = (pattern: RegExp): RuleObject => ({ kind: 'regex', pattern });
export const passwordMin = (min: number): RuleObject => ({ kind: 'passwordMin', min });

const IMPLICIT = new Set(['required', 'required_with', 'required_without_all']);
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (data: unknown, path: string[]): boolean => {
  let cur: unknown = data;
  for (const p of path) {
    if (Array.isArray(cur) ? Number.isInteger(+p) && +p < cur.length : isObj(cur) && p in cur)
      cur = (cur as Record<string, unknown>)[p];
    else return false;
  }
  return true;
};
const get = (data: unknown, path: string[]): unknown => {
  let cur: unknown = data;
  for (const p of path) cur = (cur as Record<string, unknown>)?.[p];
  return cur;
};
const keysOf = (v: unknown): string[] => (Array.isArray(v) ? v.map((_, i) => String(i)) : isObj(v) ? Object.keys(v) : []);

/** Laravel `Str::snake`-based attribute name: `tagList.0` -> `tag list.0`. */
export const attributeName = (a: string): string =>
  a
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/_/g, ' ');

/** Expands `tagList.*` against the data into concrete paths. */
function expand(data: unknown, attr: string): string[][] {
  let paths: string[][] = [[]];
  for (const seg of attr.split('.')) {
    const next: string[][] = [];
    for (const p of paths) {
      if (seg === '*') for (const k of keysOf(get(data, p))) next.push([...p, k]);
      else next.push([...p, seg]);
    }
    paths = next;
  }
  return paths;
}

/** Laravel `validateRequired`: not null, not blank string, not an empty array. */
const filled = (v: unknown): boolean =>
  !(v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0));

const sizeOf = (v: unknown, type: 'numeric' | 'array' | 'string'): number => {
  if (type === 'numeric' && (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(+v))))
    return +v;
  if (Array.isArray(v)) return v.length;
  if (isObj(v)) return Object.keys(v).length;
  return [...String(v ?? '')].length;
};

const EMAIL =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$/;
const isUrl = (v: string): boolean => {
  try {
    const u = new URL(v);
    return /^(https?|ftps?):$/.test(u.protocol) && u.hostname !== '' && !/\s/.test(v);
  } catch {
    return false;
  }
};

export interface ValidationResult {
  errors: Errors;
  /** Values of the attributes that were validated (Laravel `validated()`): only keys named in the rules. */
  validated: Record<string, unknown>;
}

export async function validate(db: Knex, data: unknown, rules: Rules): Promise<ValidationResult> {
  const errors: Errors = {};
  const add = (attr: string, msg: string) => {
    (errors[attr] ??= []).push(msg);
  };
  const validated: Record<string, unknown> = {};
  for (const [attrPattern, list] of Object.entries(rules)) {
    const names = list.filter((r): r is string => typeof r === 'string').map((r) => r.split(':')[0]);
    const type: 'numeric' | 'array' | 'string' = names.some((n) => n === 'integer' || n === 'numeric')
      ? 'numeric'
      : names.includes('array')
        ? 'array'
        : 'string';
    const sometimes = names.includes('sometimes');
    const nullable = names.includes('nullable');
    for (const path of expand(data, attrPattern)) {
      const attr = path.join('.');
      const value = get(data, path);
      const present = has(data, path);
      if (sometimes && !present) continue;
      const hasImplicit = names.some((n) => IMPLICIT.has(n));
      for (const rule of list) {
        const [name, arg] = typeof rule === 'string' ? splitRule(rule) : [rule.kind, ''];
        if (name === 'sometimes' || name === 'nullable' || name === 'bail') continue;
        const implicit = IMPLICIT.has(name);
        if (!implicit) {
          if (nullable && value === null) continue;
          if (!present) continue;
          if (typeof value === 'string' && value.trim() === '') continue;
        }
        const msg = await check(db, rule, name, arg, value, data, attr, path, type);
        if (msg) {
          add(attr, msg);
          // Laravel shouldStopValidating: once an implicit rule (required...) failed, the rest is skipped
          if (hasImplicit && implicit) break;
        }
      }
      if (present && !errors[attr]) setPath(validated, path, value);
    }
  }
  return { errors, validated };
}

function setPath(target: Record<string, unknown>, path: string[], value: unknown) {
  let cur: Record<string, unknown> = target;
  path.forEach((p, i) => {
    if (i === path.length - 1) cur[p] = value;
    else cur = (cur[p] ??= {}) as Record<string, unknown>;
  });
}

const splitRule = (r: string): [string, string] => {
  const i = r.indexOf(':');
  return i < 0 ? [r, ''] : [r.slice(0, i), r.slice(i + 1)];
};

async function check(
  db: Knex,
  rule: Rule,
  name: string,
  arg: string,
  value: unknown,
  data: unknown,
  attr: string,
  path: string[],
  type: 'numeric' | 'array' | 'string',
): Promise<string | null> {
  const a = attributeName(attr);
  const isStr = typeof value === 'string';
  const isScalarNum = typeof value === 'number' || (isStr && /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(value));
  switch (name) {
    case 'required':
      return filled(value) ? null : `The ${a} field is required.`;
    case 'required_with': {
      const others = arg.split(',');
      const anyPresent = others.some((o) => filled(get(data, sibling(path, o))));
      return !anyPresent || filled(value) ? null : `The ${a} field is required when ${others.map(attributeName).join(' / ')} is present.`;
    }
    case 'required_without_all': {
      const others = arg.split(',');
      const nonePresent = others.every((o) => !filled(get(data, sibling(path, o))));
      return !nonePresent || filled(value)
        ? null
        : `The ${a} field is required when none of ${others.map(attributeName).join(' / ')} are present.`;
    }
    case 'string':
      return isStr ? null : `The ${a} must be a string.`;
    case 'array':
      return Array.isArray(value) || isObj(value) ? null : `The ${a} must be an array.`;
    case 'integer':
      return (typeof value === 'number' && Number.isInteger(value)) || (isStr && /^[+-]?(0|[1-9]\d*)$/.test(value))
        ? null
        : `The ${a} must be an integer.`;
    case 'email':
      return isStr && EMAIL.test(value) ? null : `The ${a} must be a valid email address.`;
    case 'url':
      return isStr && isUrl(value) ? null : `The ${a} must be a valid URL.`;
    case 'max': {
      const max = Number(arg);
      if (type === 'numeric' && !isScalarNum) return null;
      return sizeOf(value, type) <= max
        ? null
        : type === 'numeric'
          ? `The ${a} must not be greater than ${max}.`
          : type === 'array'
            ? `The ${a} must not have more than ${max} items.`
            : `The ${a} must not be greater than ${max} characters.`;
    }
    case 'min': {
      const min = Number(arg);
      if (type === 'numeric' && !isScalarNum) return null;
      return sizeOf(value, type) >= min
        ? null
        : type === 'numeric'
          ? `The ${a} must be at least ${min}.`
          : type === 'array'
            ? `The ${a} must have at least ${min} items.`
            : `The ${a} must be at least ${min} characters.`;
    }
  }
  if (typeof rule !== 'string') {
    if (rule.kind === 'regex')
      return (isStr || typeof value === 'number') && rule.pattern.test(String(value)) ? null : `The ${a} format is invalid.`;
    if (rule.kind === 'passwordMin')
      return sizeOf(value, 'string') >= rule.min ? null : `The ${a} must be at least ${rule.min} characters.`;
    if (rule.kind === 'unique') {
      if (isObj(value) || Array.isArray(value)) return `The ${a} has already been taken.`;
      const q = db(rule.table).where(rule.column, value as string | number);
      if (rule.ignoreId != null) q.whereNot('id', rule.ignoreId);
      const row = await q.first('id');
      return row ? `The ${a} has already been taken.` : null;
    }
  }
  throw new Error(`validation rule not ported: ${name}`);
}

/** `required_with:title` is relative to the same parent as the attribute. */
const sibling = (path: string[], other: string): string[] => [...path.slice(0, -1), ...other.split('.')];

/** Laravel ValidationException body: first message plus "(and N more errors)". */
export function errorBody(errors: Errors): { message: string; errors: Errors } {
  const all = Object.values(errors).flat();
  const extra = all.length - 1;
  const first = all[0] ?? 'The given data was invalid.';
  return {
    message: extra > 0 ? `${first} (and ${extra} more error${extra > 1 ? 's' : ''})` : first,
    errors,
  };
}
