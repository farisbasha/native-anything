import type { MessageKey } from '../i18n';
import type { StoragePort } from '../model';

// Widget definitions are metadata; views and data access stay in the feature.
export const widgetCatalog = [
  { id: 'total', title: 'totalUsers', span: 'stat' },
  { id: 'active', title: 'activeUsers', span: 'stat' },
  { id: 'inactive', title: 'inactiveUsers', span: 'stat' },
  { id: 'administrators', title: 'administrators', span: 'stat' },
  { id: 'joined', title: 'joinedAccounts', span: 'wide' },
  { id: 'roles', title: 'userComposition', span: 'narrow' },
  { id: 'activity', title: 'recentActivity', span: 'full' },
] as const satisfies readonly {
  id: string;
  title: MessageKey;
  span: 'stat' | 'wide' | 'narrow' | 'full';
}[];
export type WidgetId = (typeof widgetCatalog)[number]['id'];
export interface WidgetLayout {
  version: 1;
  order: WidgetId[];
  hidden: WidgetId[];
}
const ids: readonly WidgetId[] = widgetCatalog.map((widget) => widget.id);
function isId(value: unknown): value is WidgetId {
  return typeof value === 'string' && ids.includes(value as WidgetId);
}
function uniqueIds(value: unknown): WidgetId[] {
  return Array.isArray(value) ? [...new Set(value.filter(isId))] : [];
}
export function defaultLayout(): WidgetLayout {
  return { version: 1, order: [...ids], hidden: [] };
}
export function normalizeLayout(value: unknown): WidgetLayout {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1)
    return defaultLayout();
  const order = uniqueIds('order' in value ? value.order : null);
  return {
    version: 1,
    order: [...order, ...ids.filter((id) => !order.includes(id))],
    hidden: uniqueIds('hidden' in value ? value.hidden : null),
  };
}
export function setWidgetVisible(
  layout: WidgetLayout,
  id: WidgetId,
  visible: boolean,
): WidgetLayout {
  if (!isId(id)) return normalizeLayout(layout);
  const next = normalizeLayout(layout);
  next.hidden = visible
    ? next.hidden.filter((item) => item !== id)
    : [...new Set([...next.hidden, id])];
  return next;
}
export function visibleWidgets(layout: WidgetLayout): WidgetId[] {
  const next = normalizeLayout(layout);
  return next.order.filter((id) => !next.hidden.includes(id));
}
// Move to the target's original position (works in either direction and for hidden items).
export function moveWidget(layout: WidgetLayout, id: WidgetId, target: WidgetId): WidgetLayout {
  const next = normalizeLayout(layout);
  const from = next.order.indexOf(id),
    to = next.order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return next;
  next.order.splice(from, 1);
  next.order.splice(to, 0, id);
  return next;
}
export function shiftWidget(layout: WidgetLayout, id: WidgetId, direction: -1 | 1): WidgetLayout {
  const next = normalizeLayout(layout);
  const index = next.order.indexOf(id);
  const target = index < 0 ? undefined : next.order[index + direction];
  return target ? moveWidget(next, id, target) : next;
}
export function layoutStorageKey(
  mode: 'demo' | 'rest',
  id: string,
  app: string,
  apiPath: string,
): string {
  return (
    'general-admin.preferences.widgets.v1:' +
    encodeURIComponent(JSON.stringify([mode, id, app, mode === 'rest' ? apiPath : '']))
  );
}
export function readWidgetLayout(
  storage: () => Pick<StoragePort, 'getItem'>,
  key: string,
): WidgetLayout {
  try {
    return normalizeLayout(JSON.parse(storage().getItem(key) ?? 'null'));
  } catch {
    return defaultLayout();
  }
}
export function saveWidgetLayout(
  storage: () => Pick<StoragePort, 'setItem'>,
  key: string,
  layout: WidgetLayout,
): boolean {
  try {
    storage().setItem(key, JSON.stringify(normalizeLayout(layout)));
    return true;
  } catch {
    return false;
  }
}
