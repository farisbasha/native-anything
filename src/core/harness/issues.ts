import { validateAgainstDetailed } from '../schema/validate.js';

/**
 * One problem `rwa validate` (or a gate) found in a file an agent wrote. Every validator in the harness returns these,
 * so an agent can fix them one by one: `code` is stable (documented in docs/harness.md), `pointer` is an RFC 6901
 * JSON pointer into the file (`""` is the whole document), `fix` says what to change. Only `error` blocks.
 */
export interface Issue {
  code: string;
  pointer: string;
  message: string;
  fix: string;
  severity: 'error' | 'warning';
}

export function issue(
  code: string,
  pointer: string,
  message: string,
  fix: string,
  severity: Issue['severity'] = 'error',
): Issue {
  return { code, pointer, message, fix, severity };
}

/** Schema errors as issues with code `schema`. */
export function schemaIssues(doc: unknown, schema: object): Issue[] {
  return validateAgainstDetailed(doc, schema).map((e) =>
    issue('schema', e.pointer, e.message, 'Change the value at this pointer to match the schema.'),
  );
}

export const hasErrors = (issues: Issue[]): boolean => issues.some((i) => i.severity === 'error');
