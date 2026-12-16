import type { Commands, DatabaseInfo, Evidence, RoutesInfo } from './types.js';
import type { DirView } from './view.js';

/** Small helpers shared by the built-in detectors. Internal: an outside detector only needs types.ts. */

export const ev = (file: string, reason: string): Evidence => ({ file, reason });

/** Quotes a word for a POSIX shell line when it needs it (folder and project names with spaces). */
export const sh = (w: string): string => (/^[\w@%+=:,./-]+$/.test(w) ? w : `'${w.replace(/'/g, `'\\''`)}'`);

const uniq = <T>(xs: T[]): T[] => [...new Set(xs)];

// ---- JavaScript / TypeScript ----

/** npm, pnpm, yarn or bun: the `packageManager` field, else the lock file here or in a parent up to the root. */
export function jsPackageManager(v: DirView): string {
  const field = v.pkg()?.json.packageManager;
  if (typeof field === 'string') {
    const m = /^(npm|pnpm|yarn|bun)@/.exec(field);
    if (m) return m[1];
  }
  const depth = v.rel === '.' ? 0 : v.rel.split('/').length;
  for (let up = 0; up <= depth; up++) {
    const at = (f: string) => `${'../'.repeat(up)}${f}`;
    if (v.exists(at('pnpm-lock.yaml'))) return 'pnpm';
    if (v.exists(at('yarn.lock'))) return 'yarn';
    if (v.exists(at('bun.lockb')) || v.exists(at('bun.lock'))) return 'bun';
    if (v.exists(at('package-lock.json'))) return 'npm';
  }
  return 'npm';
}

export function runScript(pm: string, script: string): string {
  if (pm === 'npm') return script === 'test' || script === 'start' ? `npm ${script}` : `npm run ${script}`;
  if (pm === 'bun') return `bun run ${script}`;
  return `${pm} ${script}`;
}

/** Commands from package.json scripts. `run` prefers `start` (closest to production), then `dev`, then `serve`. */
export function jsCommands(v: DirView, fallback: Partial<Commands> = {}): Commands {
  const pm = jsPackageManager(v);
  const s = v.pkg()?.scripts ?? {};
  const has = (n: string) => typeof s[n] === 'string' && !/no test specified/.test(s[n]);
  const run = ['start', 'dev', 'serve', 'develop'].find(has);
  return {
    install: `${pm} install`,
    build: has('build') ? runScript(pm, 'build') : fallback.build,
    run: run ? runScript(pm, run) : fallback.run,
    test: has('test') ? runScript(pm, 'test') : fallback.test,
    ...(fallback.reset ? { reset: fallback.reset } : {}),
  };
}

export function jsLanguage(v: DirView): string {
  const deps = v.pkg()?.deps ?? {};
  return deps.typescript || v.exists('tsconfig.json') ? 'TypeScript' : 'JavaScript';
}

/** Entry file candidates of a Node server, the first that exists. */
export function jsServerEntry(v: DirView): string[] {
  const main = v.pkg()?.json.main;
  const cands = [
    ...(typeof main === 'string' ? [main.replace(/^\.\//, '')] : []),
    ...['src', '.', 'server', 'app'].flatMap((d) =>
      ['main', 'index', 'server', 'app'].flatMap((n) =>
        ['ts', 'js', 'mjs', 'cjs'].map((x) => (d === '.' ? `${n}.${x}` : `${d}/${n}.${x}`)),
      ),
    ),
  ];
  return uniq(cands.filter((f) => v.exists(f) && !v.isDir(f))).slice(0, 1);
}

// ---- ports ----

const PORT_RES = [
  /--port[= ](\d{2,5})\b/g,
  /(?:^|\s)-p\s+(\d{2,5})\b/g,
  /\bPORT\b[^\n]{0,12}?(?:\|\||\?\?|:-|,|=)\s*['"]?(\d{2,5})\b/g,
  /\.listen\(\s*(\d{2,5})\b/g,
  /\bport\s*[:=]\s*(\d{2,5})\b/gi,
  /(?:localhost|0\.0\.0\.0|127\.0\.0\.1|\[::\]|"):(\d{2,5})\b/g,
  /\bserver\.port\s*[=:]\s*(\d{2,5})\b/g,
];

/** Port numbers written in `texts` (scripts, entry files, settings). */
export function portsIn(...texts: (string | undefined)[]): number[] {
  const out: number[] = [];
  for (const t of texts) {
    if (!t) continue;
    for (const re of PORT_RES)
      for (const m of t.matchAll(re)) {
        const n = Number(m[1]);
        if (n >= 80 && n <= 65535 && n !== 443) out.push(n);
      }
  }
  return uniq(out);
}

/** Ports from the given files and scripts, else the framework default. */
export function portsOr(
  v: DirView,
  files: string[],
  dflt: number | undefined,
  extra: string[] = [],
): number[] {
  const found = portsIn(...files.map((f) => v.text(f)), ...extra);
  return found.length ? found.slice(0, 3) : dflt ? [dflt] : [];
}

// ---- databases, ORMs and auth, by dependency name ----

/** dependency name -> engine */
const DB_DEPS: Record<string, string> = {
  pg: 'postgres',
  postgres: 'postgres',
  'pg-promise': 'postgres',
  '@neondatabase/serverless': 'postgres',
  '@vercel/postgres': 'postgres',
  mysql: 'mysql',
  mysql2: 'mysql',
  mariadb: 'mysql',
  sqlite3: 'sqlite',
  'better-sqlite3': 'sqlite',
  '@libsql/client': 'sqlite',
  mongodb: 'mongodb',
  mongoose: 'mongodb',
  redis: 'redis',
  ioredis: 'redis',
  mssql: 'sqlserver',
  tedious: 'sqlserver',
  // python
  psycopg2: 'postgres',
  'psycopg2-binary': 'postgres',
  psycopg: 'postgres',
  asyncpg: 'postgres',
  pymysql: 'mysql',
  mysqlclient: 'mysql',
  aiomysql: 'mysql',
  aiosqlite: 'sqlite',
  pymongo: 'mongodb',
  motor: 'mongodb',
  // go
  'github.com/lib/pq': 'postgres',
  'github.com/jackc/pgx': 'postgres',
  'github.com/go-sql-driver/mysql': 'mysql',
  'github.com/mattn/go-sqlite3': 'sqlite',
  'go.mongodb.org/mongo-driver': 'mongodb',
  'gorm.io/driver/postgres': 'postgres',
  'gorm.io/driver/mysql': 'mysql',
  'gorm.io/driver/sqlite': 'sqlite',
  // dart
  sqflite: 'sqlite',
  drift: 'sqlite',
  // .NET
  'Npgsql.EntityFrameworkCore.PostgreSQL': 'postgres',
  Npgsql: 'postgres',
  'Microsoft.EntityFrameworkCore.SqlServer': 'sqlserver',
  'Microsoft.EntityFrameworkCore.Sqlite': 'sqlite',
  'Pomelo.EntityFrameworkCore.MySql': 'mysql',
  'MongoDB.Driver': 'mongodb',
};

/** dependency name -> ORM / query layer */
const ORM_DEPS: Record<string, string> = {
  prisma: 'Prisma',
  '@prisma/client': 'Prisma',
  typeorm: 'TypeORM',
  sequelize: 'Sequelize',
  'drizzle-orm': 'Drizzle',
  knex: 'Knex',
  '@mikro-orm/core': 'MikroORM',
  mongoose: 'Mongoose',
  objection: 'Objection',
  kysely: 'Kysely',
  sqlalchemy: 'SQLAlchemy',
  'flask-sqlalchemy': 'SQLAlchemy',
  sqlmodel: 'SQLModel',
  'tortoise-orm': 'Tortoise',
  peewee: 'Peewee',
  'gorm.io/gorm': 'GORM',
  'entgo.io/ent': 'ent',
  'github.com/jmoiron/sqlx': 'sqlx',
  'Microsoft.EntityFrameworkCore': 'Entity Framework Core',
  drift: 'Drift',
  hive: 'Hive',
  isar: 'Isar',
};

const AUTH_DEPS: Record<string, string> = {
  'next-auth': 'next-auth',
  '@auth/core': 'auth.js',
  'better-auth': 'better-auth',
  passport: 'passport',
  '@nestjs/passport': 'passport',
  '@nestjs/jwt': 'jwt',
  jsonwebtoken: 'jwt',
  jose: 'jwt',
  '@fastify/jwt': 'jwt',
  'express-session': 'session',
  '@fastify/session': 'session',
  'cookie-session': 'session',
  'koa-session': 'session',
  '@clerk/nextjs': 'clerk',
  '@clerk/clerk-expo': 'clerk',
  '@clerk/clerk-react': 'clerk',
  '@supabase/supabase-js': 'supabase',
  '@supabase/auth-helpers-nextjs': 'supabase',
  firebase: 'firebase',
  '@react-native-firebase/auth': 'firebase',
  'firebase-admin': 'firebase',
  lucia: 'lucia',
  '@auth0/nextjs-auth0': 'auth0',
  'react-native-auth0': 'auth0',
  'expo-auth-session': 'oauth',
  // python
  'django-allauth': 'allauth',
  djangorestframework_simplejwt: 'jwt',
  'djangorestframework-simplejwt': 'jwt',
  'flask-login': 'session',
  'flask-jwt-extended': 'jwt',
  'python-jose': 'jwt',
  pyjwt: 'jwt',
  'fastapi-users': 'fastapi-users',
  authlib: 'oauth',
  // php
  'laravel/sanctum': 'sanctum',
  'laravel/passport': 'passport',
  'laravel/fortify': 'fortify',
  'laravel/breeze': 'breeze',
  'laravel/jetstream': 'jetstream',
  'tymon/jwt-auth': 'jwt',
  'symfony/security-bundle': 'symfony-security',
  'lexik/jwt-authentication-bundle': 'jwt',
  // go / rust / dart / .NET
  'github.com/golang-jwt/jwt': 'jwt',
  'github.com/golang-jwt/jwt/v5': 'jwt',
  'github.com/golang-jwt/jwt/v4': 'jwt',
  jsonwebtoken_rs: 'jwt',
  firebase_auth: 'firebase',
  'Microsoft.AspNetCore.Authentication.JwtBearer': 'jwt',
  'Microsoft.AspNetCore.Identity.EntityFrameworkCore': 'aspnet-identity',
};

export interface DepFacts {
  database?: DatabaseInfo;
  auth: string[];
  evidence: Evidence[];
}

/** Engines, ORM and auth style from dependency names; `file` is the manifest they came from. */
export function depFacts(all: string[], file: string, urlEnv?: string): DepFacts {
  const names = uniq(all);
  const engines = uniq(names.map((n) => DB_DEPS[n]).filter((x): x is string => !!x));
  const orm = names.map((n) => ORM_DEPS[n]).find((x) => !!x);
  const auth = uniq(names.map((n) => AUTH_DEPS[n]).filter((x): x is string => !!x));
  const evidence: Evidence[] = [];
  const dbNames = names.filter((n) => DB_DEPS[n] || ORM_DEPS[n]);
  if (dbNames.length) evidence.push(ev(file, `database: ${dbNames.slice(0, 4).join(', ')}`));
  const authNames = names.filter((n) => AUTH_DEPS[n]);
  if (authNames.length) evidence.push(ev(file, `auth: ${authNames.slice(0, 4).join(', ')}`));
  return {
    database:
      engines.length || orm ? { engines, ...(orm ? { orm } : {}), ...(urlEnv ? { urlEnv } : {}) } : undefined,
    auth,
    evidence,
  };
}

/** Prisma: the datasource provider and the env variable of its URL. */
export function prismaFacts(v: DirView): { database?: DatabaseInfo; evidence: Evidence[] } {
  const f = v.first('prisma/schema.prisma', 'schema.prisma');
  const t = f ? v.text(f) : undefined;
  if (!f || !t) return { evidence: [] };
  const block = /datasource\s+\w+\s*\{([\s\S]*?)\}/.exec(t)?.[1] ?? '';
  const provider = /provider\s*=\s*"(\w+)"/.exec(block)?.[1];
  const env = /url\s*=\s*env\("([A-Z0-9_]+)"\)/.exec(block)?.[1];
  const engine = provider === 'postgresql' ? 'postgres' : provider === 'sqlserver' ? 'sqlserver' : provider;
  return {
    database: { engines: engine ? [engine] : [], orm: 'Prisma', ...(env ? { urlEnv: env } : {}) },
    evidence: [ev(f, `Prisma datasource ${provider ?? '?'}`)],
  };
}

export function mergeDb(...xs: (DatabaseInfo | undefined)[]): DatabaseInfo | undefined {
  const have = xs.filter((x): x is DatabaseInfo => !!x);
  if (!have.length) return undefined;
  return {
    engines: uniq(have.flatMap((x) => x.engines)),
    ...(have.find((x) => x.orm)?.orm ? { orm: have.find((x) => x.orm)?.orm } : {}),
    ...(have.find((x) => x.urlEnv)?.urlEnv ? { urlEnv: have.find((x) => x.urlEnv)?.urlEnv } : {}),
  };
}

// ---- routes ----

const OPENAPI_NAMES = /^(openapi|swagger)(\.v\d)?\.(ya?ml|json)$/i;

/** OpenAPI / Swagger files of the folder (top level, docs/, api/, spec/). */
export function openApiFiles(v: DirView): string[] {
  return ['.', 'docs', 'api', 'spec', 'specs', 'openapi', 'swagger', 'public']
    .flatMap((d) => v.match(OPENAPI_NAMES, d))
    .filter((f) => {
      const t = v.text(f) ?? '';
      return /["']?(openapi|swagger)["']?\s*:/.test(t.slice(0, 4000));
    })
    .sort();
}

/** Route info from framework route files, with an OpenAPI file preferred as the corpus source. */
export function routesFrom(v: DirView, files: string[]): RoutesInfo {
  const oa = openApiFiles(v);
  if (oa.length) return { source: 'openapi', files: oa };
  const have = files.filter((f) => v.exists(f));
  return have.length ? { source: 'files', files: have } : { source: 'none', files: [] };
}

export function existing(v: DirView, files: string[]): string[] {
  return files.filter((f) => v.exists(f));
}

/** Source files under `dirs` whose text matches `re` (bounded). */
export function filesMatching(v: DirView, exts: string[], re: RegExp, limit = 8, under?: string): string[] {
  const out: string[] = [];
  for (const f of v.find(exts, { limit: 300, under })) {
    if (out.length >= limit) break;
    if (re.test(v.text(f) ?? '')) out.push(f);
  }
  return out;
}
