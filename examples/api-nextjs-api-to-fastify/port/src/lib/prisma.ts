import { PrismaClient } from '@prisma/client';

// One client per process. Next.js needed a globalThis guard because dev reloads re-evaluate modules; Express does not.
export const prisma = new PrismaClient();
