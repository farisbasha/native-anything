import { drizzle } from 'drizzle-orm/node-postgres';
import { pgTable } from 'drizzle-orm/pg-core';
export const users = pgTable('users', {});
export const db = drizzle(process.env.DATABASE_URL as string);
