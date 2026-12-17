import { ev, existing } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

/** Composer packages that install WordPress core (Bedrock and similar setups). */
const CORE_PACKAGES = [
  'roots/wordpress',
  'roots/wordpress-no-content',
  'johnpbloch/wordpress',
  'johnpbloch/wordpress-core',
];

/**
 * A WordPress site: core files (`wp-includes/version.php` with `$wp_version`), a Composer setup that requires WordPress core
 * (Bedrock), or a repository that keeps only `wp-content/` with its themes. `wp-config.php` is only checked for existence,
 * never read: it holds the database password and the salts.
 */
export const wordpress: Detector = {
  id: 'wordpress',
  title: 'WordPress',
  language: 'PHP',
  frameworkId: 'wordpress',
  kind: 'web-app',
  supersedes: ['php'],
  manifests: ['wp-includes/version.php', 'composer.json', 'wp-config-sample.php', 'wp-content'],
  detect(v) {
    const versionFile = v.text('wp-includes/version.php');
    const coreVersion = versionFile ? /\$wp_version\s*=\s*'([^']+)'/.exec(versionFile)?.[1] : undefined;
    const req = v.composer() ?? {};
    const corePkg = CORE_PACKAGES.find((p) => req[p]);
    const contentRoot = ['wp-content', 'web/app', 'app'].find(
      (d) => v.isDir(`${d}/themes`) && (d === 'wp-content' || !!corePkg),
    );
    const themes = contentRoot
      ? v
          .list(`${contentRoot}/themes`)
          .filter(
            (e) => e.dir && /Theme Name:/i.test(v.text(`${contentRoot}/themes/${e.name}/style.css`) ?? ''),
          )
          .map((e) => e.name)
      : [];
    if (!coreVersion && !corePkg && themes.length === 0) return undefined;
    const block = themes.filter(
      (t) =>
        v.exists(`${contentRoot}/themes/${t}/theme.json`) &&
        v.exists(`${contentRoot}/themes/${t}/templates/index.html`),
    );
    const config = existing(v, ['wp-config.php', 'wp-config-sample.php']);
    const evidence = [
      ...(coreVersion ? [ev('wp-includes/version.php', `$wp_version = '${coreVersion}'`)] : []),
      ...(corePkg ? [ev('composer.json', `dependency ${corePkg}`)] : []),
      ...config.map((f) =>
        ev(
          f,
          f === 'wp-config.php'
            ? 'WordPress configuration (exists; not read)'
            : 'WordPress sample configuration',
        ),
      ),
      ...themes.map((t) =>
        ev(
          `${contentRoot}/themes/${t}/style.css`,
          `theme "${t}"${block.includes(t) ? ' (block theme: theme.json, templates/)' : ''}`,
        ),
      ),
    ];
    return {
      language: 'PHP',
      version: coreVersion ?? (corePkg ? cleanVersion(req[corePkg]) : undefined),
      kind: 'web-app',
      platforms: ['server'],
      entrypoints: existing(v, ['index.php', 'web/index.php', 'wp-blog-header.php']),
      commands: {
        // WP-CLI's built-in server: a guess, since WordPress has no run script of its own (needs PHP and a MySQL database)
        run: 'wp server --host=127.0.0.1 --port=8080',
        ...(corePkg ? { install: 'composer install' } : {}),
      },
      ports: [8080],
      database: { engines: ['mysql'] },
      packageManager: corePkg ? 'composer' : undefined,
      features: [
        ...(themes.length > block.length ? ['classic-theme'] : []),
        ...(block.length ? ['block-theme'] : []),
      ],
      confidence: coreVersion ? 0.98 : corePkg ? 0.95 : 0.7,
      evidence,
    };
  },
};
