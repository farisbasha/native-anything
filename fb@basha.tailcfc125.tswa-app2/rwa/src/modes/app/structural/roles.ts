import type { ElementTree, ItemRole } from './types.js';

/**
 * Role capability model. A tree source can only report the role distinctions its platform exposes:
 * Android uiautomator has no link role (a link is a clickable view, read as a button), so `link` and
 * `button` are one class there. A source declares the groups of roles it cannot tell apart in
 * `capabilities.roleGroups`; the comparator then judges roles at the coarsest precision both sides
 * can express, and records a note instead of a finding when two roles only differ below that precision.
 *
 * Roles the platform CAN express are never merged: an actionable that turns into static text, a
 * heading that turns into plain text, or a button that turns into a text box still differ.
 */
export type RoleGroups = ItemRole[][];

/** What `link` and `button` are called when a tree cannot tell them apart. */
export const ACTIONABLE = 'actionable';

/**
 * Groups a source is known to have even when an older recording does not carry the capability: every
 * Android uiautomator dump lacks the link role, whenever it was captured.
 */
const groupsOf = (t: Pick<ElementTree, 'capabilities' | 'source'>): RoleGroups =>
  t.capabilities?.roleGroups ?? (t.source === 'android-uiautomator' ? [['button', 'link']] : []);

/** Merges the groups of both trees (transitively) into one role -> family-id map. */
export function roleFamilies(
  ...trees: Array<Pick<ElementTree, 'capabilities' | 'source'>>
): Map<ItemRole, string> {
  const parent = new Map<ItemRole, ItemRole>();
  const find = (r: ItemRole): ItemRole => {
    let p = parent.get(r) ?? r;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p) ?? p;
    parent.set(r, p);
    return p;
  };
  for (const t of trees)
    for (const group of groupsOf(t)) for (const r of group.slice(1)) parent.set(find(r), find(group[0]));
  const fam = new Map<ItemRole, string>();
  for (const t of trees)
    for (const group of groupsOf(t)) for (const r of group) fam.set(r, familyName(group.map(find)));
  return fam;
}

const familyName = (roles: ItemRole[]): string =>
  roles.every((r) => r === 'button' || r === 'link') ? ACTIONABLE : [...new Set(roles)].sort().join('|');

/** Role precision shared by both trees. */
export interface RoleModel {
  /** Family id of a role (the role itself when no tree merges it). */
  family(role: ItemRole): string;
  /** true when the roles differ in name but not at the shared precision. */
  limited(a: ItemRole, b: ItemRole): boolean;
}

export function roleModel(ref: ElementTree, cand: ElementTree): RoleModel {
  const fam = roleFamilies(ref, cand);
  const family = (r: ItemRole) => fam.get(r) ?? r;
  return { family, limited: (a, b) => a !== b && family(a) === family(b) };
}
