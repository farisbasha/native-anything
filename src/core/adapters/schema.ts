import fs from 'node:fs';
import path from 'node:path';

import { validateAgainst } from '../schema/validate.js';

export const ADAPTER_SCHEMA_ID = 'rewrite-anything/adapter-protocol@0';

let cached: Record<string, unknown> | undefined;

export function loadAdapterSchema(): Record<string, unknown> {
  cached ??= JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, '../schema/adapter-protocol.v0.json'), 'utf8'),
  );
  return cached as Record<string, unknown>;
}

/** Validates `value` against one named definition (`$defs.<name>`) of the protocol schema. Returns error lines. */
export function validateDef(value: unknown, name: string): string[] {
  const schema = loadAdapterSchema();
  const defs = schema.$defs as Record<string, unknown>;
  if (!(name in defs)) throw new Error(`no definition "${name}" in the adapter protocol schema`);
  return validateAgainst(value, { ...schema, $ref: `#/$defs/${name}` });
}
