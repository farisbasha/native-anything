export type Role = 'admin' | 'viewer';
export type UserStatus = 'active' | 'inactive';
export const permissionList = [
  'dashboard:read',
  'users:read',
  'users:write',
  'settings:read',
] as const;
export type Permission = (typeof permissionList)[number];
export type Locale = 'en' | 'ar';
export type Theme = 'light' | 'dark' | 'system';
export interface Identity {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface User extends Identity {
  status: UserStatus;
  createdAt: string;
}
export type UserInput = Pick<User, 'name' | 'email' | 'role' | 'status'>;
export interface Activity {
  id: string;
  action: 'created' | 'updated' | 'deleted';
  subject: string;
  at: string;
}
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export interface AuthProvider {
  getSession(): Promise<Identity | null>;
  signOut(): Promise<void>;
}
export interface DemoAuthProvider extends AuthProvider {
  signInAs(role: Role): Promise<Identity>;
}
export interface DataProvider {
  listUsers(): Promise<User[]>;
  listActivity(): Promise<Activity[]>;
  createUser(input: UserInput): Promise<User>;
  updateUser(id: string, input: UserInput): Promise<User>;
  deleteUser(id: string): Promise<void>;
}
const permissions: Record<Role, readonly Permission[]> = {
  admin: ['dashboard:read', 'users:read', 'users:write', 'settings:read'],
  viewer: ['dashboard:read', 'users:read', 'settings:read'],
};
export function roleCan(role: Role, permission: Permission): boolean {
  return Object.hasOwn(permissions, role) && permissions[role].includes(permission);
}
export function can(identity: Identity | null, permission: Permission): boolean {
  return identity !== null && roleCan(identity.role, permission);
}
export function validateUser(input: UserInput): UserInput {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2 || name.length > 100) throw new Error('invalidName');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('invalidEmail');
  if (!['admin', 'viewer'].includes(input.role) || !['active', 'inactive'].includes(input.status))
    throw new Error('invalidUser');
  return { name, email, role: input.role, status: input.status };
}
