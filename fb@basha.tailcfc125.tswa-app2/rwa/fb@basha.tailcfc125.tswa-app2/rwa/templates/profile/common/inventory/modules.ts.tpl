/**
 * Curated map from {{framework}} packages to their target counterparts, like `rn-expo/inventory/modules.ts`.
 * `effort` is what porting that dependency costs when a unit uses it:
 *   drop   nothing to port (build tooling, dev-only)
 *   easy   one view or one system call
 *   medium a few views or a small layer of code
 *   hard   a real chunk of work (custom drawing, native SDK, no 1:1 API)
 */
export type Effort = 'drop' | 'easy' | 'medium' | 'hard';

export interface ModuleMapping {
  /** Exact package names; a trailing `*` makes it a prefix match. */
  match: string[];
  effort: Effort;
  target: string;
  note: string;
}

// TODO(profile): add entries. Every entry needs a note on what to watch for.
export const MODULE_TABLE: ModuleMapping[] = [];
