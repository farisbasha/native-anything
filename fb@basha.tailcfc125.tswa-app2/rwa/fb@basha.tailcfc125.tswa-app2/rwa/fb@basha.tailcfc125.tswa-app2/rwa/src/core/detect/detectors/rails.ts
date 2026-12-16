import { ev, existing, openApiFiles, portsIn } from '../lib.js';
import type { Detector } from '../types.js';

const ENGINES: Record<string, string> = {
  postgresql: 'postgres',
  mysql2: 'mysql',
  trilogy: 'mysql',
  sqlite3: 'sqlite',
};
const AUTH: Record<string, string> = {
  devise: 'devise',
  'devise-jwt': 'jwt',
  jwt: 'jwt',
  doorkeeper: 'oauth',
  omniauth: 'oauth',
  sorcery: 'sorcery',
  rodauth: 'rodauth',
};

export const rails: Detector = {
  id: 'rails',
  title: 'Ruby on Rails',
  language: 'Ruby',
  frameworkId: 'rails',
  kind: 'backend',
  supersedes: ['react-web', 'vue', 'svelte'],
  manifests: ['Gemfile'],
  detect(v) {
    const gem = v.text('Gemfile');
    if (!gem || !/^\s*gem\s+['"]rails['"]/m.test(gem)) return undefined;
    const lock = v.text('Gemfile.lock') ?? '';
    const version =
      /^\s{4}rails \(([\d.]+)\)/m.exec(lock)?.[1] ??
      /gem\s+['"]rails['"]\s*,\s*['"][~>=\s]*([\d.]+)/.exec(gem)?.[1];
    const db = v.yaml('config/database.yml');
    const adapter = JSON.stringify(db ?? {}).match(/"adapter":"(\w+)"/)?.[1];
    const gems = [...gem.matchAll(/^\s*gem\s+['"]([\w-]+)['"]/gm)].map((m) => m[1]);
    const auth = [...new Set(gems.map((g) => AUTH[g]).filter((x): x is string => !!x))];
    const apiOnly = /config\.api_only\s*=\s*true/.test(v.text('config/application.rb') ?? '');
    const oa = openApiFiles(v);
    const ports = portsIn(v.text('config/puma.rb'));
    return {
      language: 'Ruby',
      version,
      kind: 'backend',
      platforms: ['server'],
      entrypoints: existing(v, ['config.ru', 'config/application.rb']),
      routes: oa.length
        ? { source: 'openapi', files: oa }
        : {
            source: v.exists('config/routes.rb') ? 'files' : 'none',
            files: existing(v, ['config/routes.rb']),
          },
      commands: {
        install: 'bundle install',
        run: `bin/rails server -p ${ports[0] ?? 3000}`,
        test: gems.includes('rspec-rails') ? 'bundle exec rspec' : 'bin/rails test',
        reset: 'bin/rails db:reset',
      },
      ports: ports.length ? ports.slice(0, 1) : [3000],
      database: {
        engines: adapter ? [ENGINES[adapter] ?? adapter] : [],
        orm: 'Active Record',
        ...(/DATABASE_URL/.test(v.text('config/database.yml') ?? '') ? { urlEnv: 'DATABASE_URL' } : {}),
      },
      auth,
      packageManager: 'bundler',
      features: apiOnly ? ['api-only'] : [],
      confidence: v.exists('config/routes.rb') ? 0.97 : 0.88,
      evidence: [
        ev('Gemfile', 'gem rails'),
        ...(adapter ? [ev('config/database.yml', `adapter ${adapter}`)] : []),
        ...(auth.length ? [ev('Gemfile', `auth: ${auth.join(', ')}`)] : []),
      ],
    };
  },
};
