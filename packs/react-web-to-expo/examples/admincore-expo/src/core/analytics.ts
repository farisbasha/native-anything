import type { User } from './model';

export type JoinPeriod = 7 | 30;
export interface JoinBucket {
  date: Date;
  count: number;
}

/** Counts the current records, not historical snapshots or cumulative signups. */
export function summarizeUsers(users: readonly User[]) {
  let active = 0,
    administrators = 0,
    viewers = 0;
  for (const user of users) {
    if (user.status === 'active') active += 1;
    if (user.role === 'admin') administrators += 1;
    if (user.role === 'viewer') viewers += 1;
  }
  return { total: users.length, active, inactive: users.length - active, administrators, viewers };
}

/** Local calendar days (including today); safe across daylight-saving changes. */
export function groupUsersByJoinDate(
  users: readonly Pick<User, 'createdAt'>[],
  days: JoinPeriod,
  now = new Date(),
): JoinBucket[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(midnight);
    date.setDate(date.getDate() - (days - 1 - index));
    return { date, count: 0 };
  });
  const byDay = new Map(buckets.map((bucket) => [bucket.date.getTime(), bucket]));
  for (const user of users) {
    const created = new Date(user.createdAt);
    if (!Number.isFinite(created.getTime()) || created > now) continue;
    created.setHours(0, 0, 0, 0);
    const bucket = byDay.get(created.getTime());
    if (bucket) bucket.count += 1;
  }
  return buckets;
}
