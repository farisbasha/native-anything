import type { Evidence, Stack } from './types.js';
import { DirView } from './view.js';

/**
 * Table names and seed hints for a backend, read from its schema and migration files (Prisma, Django models, Laravel and
 * Knex migrations, Rails schema, TypeORM and JPA entities, SQLAlchemy, plain SQL). Reads files only. Used by
 * `rwa init --auto` to write a database mapping skeleton. Internal.
 */
export interface SchemaFacts {
  tables: string[];
  evidence: Evidence[];
  /** How the original's data is seeded, when a seeder exists (command or file). */
  seed?: string;
}

const MAX_TABLES = 40;

const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

/** Rails / Laravel style plural of a model name (good enough for a skeleton the user checks). */
const plural = (s: string) =>
  /(s|x|ch|sh)$/.test(s) ? `${s}es` : /[^aeiou]y$/.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`;

export function schemaFacts(root: string, s: Stack): SchemaFacts {
  const v = new DirView(root, s.dir);
  const tables = new Set<string>();
  const evidence: Evidence[] = [];
  const add = (file: string, names: string[], how: string) => {
    const fresh = names.filter(
      (n) => n && !tables.has(n) && !/^(migrations|schema_migrations|django_\w+|auth_\w+)$/.test(n),
    );
    for (const n of fresh) if (tables.size < MAX_TABLES) tables.add(n);
    if (fresh.length)
      evidence.push({
        file,
        reason: `${how}: ${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? '...' : ''}`,
      });
  };
  const all = (re: RegExp, t: string, group = 1) => [...t.matchAll(re)].map((m) => m[group]);

  // Prisma
  const prisma = v.first('prisma/schema.prisma', 'schema.prisma');
  if (prisma) {
    const t = v.text(prisma) ?? '';
    const names = [...t.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)].map(
      (m) => /@@map\("([^"]+)"\)/.exec(m[2])?.[1] ?? m[1],
    );
    add(prisma, names, 'Prisma models');
  }
  // Rails
  const rb = v.text('db/schema.rb');
  if (rb) add('db/schema.rb', all(/create_table\s+"(\w+)"/g, rb), 'Rails schema');
  // Laravel / Knex / any JS or PHP migration
  for (const f of v.find(['.php', '.js', '.ts'], {
    under: v.isDir('database/migrations') ? 'database/migrations' : 'migrations',
    limit: 200,
  })) {
    const t = v.text(f) ?? '';
    add(
      f,
      [...all(/Schema::create\(\s*['"](\w+)['"]/g, t), ...all(/createTable\(\s*['"](\w+)['"]/g, t)],
      'migration',
    );
  }
  // SQL migrations anywhere under the stack (bounded)
  for (const f of v.find(['.sql'], { limit: 60 }))
    add(
      f,
      all(/create\s+table\s+(?:if\s+not\s+exists\s+)?[`"[]?(?:\w+[`"\]]?\.)?[`"[]?(\w+)/gi, v.text(f) ?? ''),
      'SQL',
    );
  // Source-level models (bounded)
  const lang = s.language;
  const exts =
    lang === 'Python'
      ? ['.py']
      : lang === 'Java'
        ? ['.java']
        : lang === 'Kotlin'
          ? ['.kt']
          : lang === 'C#'
            ? ['.cs']
            : ['.ts'];
  for (const f of v.find(exts, { limit: 300 })) {
    if (/(^|\/)(tests?|node_modules|migrations)\//.test(f) && !f.endsWith('.sql')) continue;
    const t = v.text(f) ?? '';
    if (lang === 'Python') {
      add(f, all(/__tablename__\s*=\s*['"](\w+)['"]/g, t), 'SQLAlchemy model');
      if (s.frameworkId === 'django') {
        const app = f.split('/').slice(-2, -1)[0] ?? '';
        add(
          f,
          all(/class\s+(\w+)\((?:models\.)?Model\)/g, t).map((m) => `${app}_${m.toLowerCase()}`),
          'Django model',
        );
      }
    } else if (lang === 'Java' || lang === 'Kotlin') {
      if (/@Entity\b/.test(t))
        add(
          f,
          [
            /@Table\(\s*name\s*=\s*"(\w+)"/.exec(t)?.[1] ??
              snake(/(?:class|record)\s+(\w+)/.exec(t)?.[1] ?? ''),
          ],
          'JPA entity',
        );
    } else if (lang === 'C#') {
      add(f, all(/DbSet<\w+>\s+(\w+)\s*\{/g, t), 'EF Core DbSet');
    } else {
      for (const m of t.matchAll(/@Entity\(\s*(?:['"](\w+)['"])?[^)]*\)\s*(?:export\s+)?class\s+(\w+)/g))
        add(f, [m[1] ?? snake(m[2])], 'TypeORM entity');
    }
  }
  if (s.frameworkId === 'rails' && !rb)
    for (const f of v.find(['.rb'], { under: 'app/models', limit: 100 }))
      add(
        f,
        all(/class\s+(\w+)\s*<\s*ApplicationRecord/g, v.text(f) ?? '').map((m) => plural(snake(m))),
        'Active Record model',
      );

  let seed: string | undefined;
  if (v.exists('database/seeders/DatabaseSeeder.php')) seed = 'php artisan db:seed --force';
  else if (v.exists('db/seeds.rb')) seed = 'bin/rails db:seed';
  else if (v.exists('prisma/seed.ts') || v.exists('prisma/seed.js')) seed = 'npx prisma db seed';
  else if (v.pkg()?.scripts.seed) seed = `${s.packageManager ?? 'npm'} run seed`;
  else if (v.isDir('fixtures') && s.frameworkId === 'django')
    seed = 'python manage.py loaddata fixtures/*.json';
  return { tables: [...tables].sort(), evidence, ...(seed ? { seed } : {}) };
}
