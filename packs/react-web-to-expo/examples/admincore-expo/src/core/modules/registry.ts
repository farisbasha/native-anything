import type { MessageKey } from '../i18n';
import { can, permissionList } from '../model';
import type { Identity, Permission } from '../model';
import type { ProviderBundle } from '../providers/contract';

export type ProviderMode = ProviderBundle['mode'];
export interface ModuleDefinition {
  readonly id: string;
  readonly path: string;
  readonly label: MessageKey;
  readonly permission: Permission;
  readonly defaultEnabled: boolean;
  readonly modes?: readonly ProviderMode[];
}
export type ModuleAccess = 'allowed' | 'disabled' | 'forbidden';
export interface ModuleScope {
  readonly enabled: readonly string[];
  readonly identity: Identity | null;
  readonly mode: ProviderMode;
}

// Only static, canonical routes are supported. The public login route is reserved.
export function defineModules<const T extends readonly ModuleDefinition[]>(definitions: T): T {
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const item of definitions) {
    if (!/^[a-z][a-z0-9-]*$/.test(item.id) || ids.has(item.id))
      throw new Error(`Invalid or duplicate module id: ${item.id}`);
    if (
      !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(item.path) ||
      item.path === '/login' ||
      item.path.startsWith('/login/') ||
      paths.has(item.path)
    )
      throw new Error(`Invalid, reserved or duplicate module path: ${item.path}`);
    if (!permissionList.includes(item.permission) || typeof item.defaultEnabled !== 'boolean')
      throw new Error(`Invalid module policy: ${item.id}`);
    if (
      item.modes &&
      (!item.modes.length || item.modes.some((mode) => mode !== 'demo' && mode !== 'rest'))
    )
      throw new Error(`Invalid module provider modes: ${item.id}`);
    ids.add(item.id);
    paths.add(item.path);
  }
  return definitions;
}

export const modules = defineModules([
  {
    id: 'dashboard',
    path: '/',
    label: 'dashboard',
    permission: 'dashboard:read',
    defaultEnabled: true,
  },
  { id: 'users', path: '/users', label: 'users', permission: 'users:read', defaultEnabled: true },
  {
    id: 'activity',
    path: '/activity',
    label: 'activityLog',
    permission: 'users:read',
    defaultEnabled: true,
  },
  {
    id: 'access',
    path: '/access',
    label: 'accessOverview',
    permission: 'users:write',
    defaultEnabled: false,
  },
  {
    id: 'settings',
    path: '/settings',
    label: 'settings',
    permission: 'settings:read',
    defaultEnabled: true,
  },
] as const);
export type ModuleId = (typeof modules)[number]['id'];

export function parseEnabledModules(raw: string | undefined) {
  const ids: readonly ModuleId[] = modules.map((item) => item.id);
  if (raw === undefined || raw.trim() === '*')
    return {
      enabled: modules.filter((item) => item.defaultEnabled).map((item) => item.id),
      unknown: [] as string[],
    };
  const requested = [
    ...new Set(
      raw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];
  const unknown = requested.filter((id) => !ids.includes(id as ModuleId));
  const enabled = unknown.length ? [] : ids.filter((id) => requested.includes(id));
  return { enabled, unknown };
}

export function moduleAccess(item: ModuleDefinition, scope: ModuleScope): ModuleAccess {
  if (!scope.enabled.includes(item.id) || (item.modes && !item.modes.includes(scope.mode)))
    return 'disabled';
  return can(scope.identity, item.permission) ? 'allowed' : 'forbidden';
}
export function accessibleModules<T extends ModuleDefinition>(
  catalog: readonly T[],
  scope: ModuleScope,
): T[] {
  return catalog.filter((item) => moduleAccess(item, scope) === 'allowed');
}
export function homePath(catalog: readonly ModuleDefinition[], scope: ModuleScope): string | null {
  const visible = accessibleModules(catalog, scope);
  return visible.find((item) => item.path === '/')?.path ?? visible[0]?.path ?? null;
}
export function moduleForPath<T extends ModuleDefinition>(
  catalog: readonly T[],
  pathname: string,
): T | undefined {
  const canonical = pathname.replace(/\/+$/, '') || '/';
  return catalog.find((item) => item.path === canonical);
}
