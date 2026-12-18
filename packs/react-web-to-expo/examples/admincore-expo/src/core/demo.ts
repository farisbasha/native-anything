import { can, validateUser } from './model';
import { activity, collection, user } from './providers/decode';
import type {
  Activity,
  DataProvider,
  DemoAuthProvider,
  Identity,
  Role,
  StoragePort,
  User,
} from './model';
// Port (determinism.08): Hermes has no crypto.randomUUID, so new records take a counter id (pathId-safe).
let counter = 0;
function nextId(): string {
  const random = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (random) return random.call((globalThis as { crypto?: unknown }).crypto);
  counter += 1;
  return `local-${Date.now().toString(36)}-${counter}`;
}
export const DATA_KEY = 'general-admin.demo.data.v1';
export const SESSION_KEY = 'general-admin.demo.session.v1';
const identities: Record<Role, Identity> = {
  admin: { id: 'demo-admin', name: 'Alex Morgan', email: 'admin@example.test', role: 'admin' },
  viewer: { id: 'demo-viewer', name: 'Sam Taylor', email: 'viewer@example.test', role: 'viewer' },
};
interface Database {
  users: User[];
  activity: Activity[];
}
const seedNames = [
  'Olivia Chen',
  'Noah Williams',
  'Amelia Hassan',
  'Liam Garcia',
  'Sophia Ahmed',
  'Ethan Patel',
  'Isabella Martin',
  'James Ali',
  'Mia Robinson',
  'Lucas Kim',
  'Charlotte Lee',
  'Henry Smith',
];
function seed(now: () => Date): Database {
  const users = seedNames.map((name, index): User => ({
    id: `sample-${index + 1}`,
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.test`,
    role: index % 5 === 0 ? 'admin' : 'viewer',
    status: index % 4 === 3 ? 'inactive' : 'active',
    createdAt: new Date(now().getTime() - index * 2 * 86400000).toISOString(),
  }));
  return {
    users,
    activity: users.slice(0, 5).map((user) => ({
      id: `seed-${user.id}`,
      action: 'created',
      subject: user.name,
      at: user.createdAt,
    })),
  };
}
export function createDemoAuth(storage: StoragePort): DemoAuthProvider {
  return {
    async getSession() {
      const role = storage.getItem(SESSION_KEY);
      return role === 'admin' || role === 'viewer' ? { ...identities[role] } : null;
    },
    async signInAs(role) {
      if (role !== 'admin' && role !== 'viewer') throw new Error('invalidRole');
      storage.setItem(SESSION_KEY, role);
      return { ...identities[role] };
    },
    async signOut() {
      storage.removeItem(SESSION_KEY);
    },
  };
}
export function createDemoData(
  storage: StoragePort,
  auth: DemoAuthProvider,
  now = () => new Date(),
  id = nextId,
): DataProvider {
  const load = (): Database => {
    const raw = storage.getItem(DATA_KEY);
    if (raw === null) {
      const db = seed(now);
      save(db);
      return db;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !('users' in parsed) || !('activity' in parsed))
        throw new Error('invalidDemoData');
      return {
        users: collection(parsed.users, user),
        activity: collection(parsed.activity, activity),
      };
    } catch {
      // Do not silently reset or overwrite a damaged saved database.
      throw new Error('invalidDemoData');
    }
  };
  const save = (db: Database) => storage.setItem(DATA_KEY, JSON.stringify(db));
  const requirePermission = async (write = false) => {
    if (!can(await auth.getSession(), write ? 'users:write' : 'users:read'))
      throw new Error('forbidden');
  };
  const log = (db: Database, action: Activity['action'], subject: string) => {
    db.activity.unshift({ id: id(), action, subject, at: now().toISOString() });
    db.activity = db.activity.slice(0, 100);
  };
  const ensureUnique = (db: Database, email: string, except?: string) => {
    if (db.users.some((user) => user.email.toLowerCase() === email && user.id !== except))
      throw new Error('duplicateEmail');
  };
  return {
    async listUsers() {
      await requirePermission();
      return load().users;
    },
    async listActivity() {
      await requirePermission();
      return load().activity;
    },
    async createUser(input) {
      await requirePermission(true);
      const db = load();
      const values = validateUser(input);
      ensureUnique(db, values.email);
      const user = { ...values, id: id(), createdAt: now().toISOString() };
      db.users.unshift(user);
      log(db, 'created', user.name);
      save(db);
      return user;
    },
    async updateUser(userId, input) {
      await requirePermission(true);
      const db = load();
      const index = db.users.findIndex((user) => user.id === userId);
      if (index < 0) throw new Error('notFound');
      const values = validateUser(input);
      ensureUnique(db, values.email, userId);
      const user = { ...db.users[index], ...values };
      db.users[index] = user;
      log(db, 'updated', user.name);
      save(db);
      return user;
    },
    async deleteUser(userId) {
      await requirePermission(true);
      const db = load();
      const user = db.users.find((item) => item.id === userId);
      if (!user) throw new Error('notFound');
      db.users = db.users.filter((item) => item.id !== userId);
      log(db, 'deleted', user.name);
      save(db);
    },
  };
}
