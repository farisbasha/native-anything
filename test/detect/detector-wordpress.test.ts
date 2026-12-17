import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { wordpress } from '../../src/core/detect/detectors/wordpress.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = (n: string) => path.join(repo, 'test/fixtures/detect', n);

describe('wordpress detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('wordpress'), 'add the detector to src/core/detect/registry.ts');
  });

  it('reads the version from wp-includes/version.php and tells a classic theme from a block theme', () => {
    const r = detectStacks(fx('wordpress'), { detectors: [wordpress] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.kind}`),
      ['. wordpress web-app'],
    );
    const s = r.stacks[0];
    assert.equal(s.version, '7.2');
    assert.deepEqual(s.features, ['classic-theme', 'block-theme']);
    assert.ok(s.evidence.some((e) => e.file === 'wp-includes/version.php'));
  });

  it('finds a Composer (Bedrock) site by its core package, over the plain PHP fallback', () => {
    const r = detectStacks(fx('wordpress-bedrock'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. wordpress'],
    );
    assert.equal(r.stacks[0].version, '6.8.3');
    assert.equal(r.stacks[0].packageManager, 'composer');
  });

  it('never reads wp-config.php, and a PHP project without WordPress is not one', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-wp-'));
    try {
      fs.mkdirSync(path.join(d, 'wp-includes'));
      fs.writeFileSync(path.join(d, 'wp-includes/version.php'), "<?php $wp_version = '7.2';\n");
      fs.writeFileSync(path.join(d, 'wp-config.php'), "<?php define( 'DB_PASSWORD', 'secret-value' );\n");
      const s = detectStacks(d, { detectors: [wordpress] }).stacks[0];
      assert.doesNotMatch(JSON.stringify(s), /secret-value/);
      fs.rmSync(path.join(d, 'wp-includes'), { recursive: true });
      fs.rmSync(path.join(d, 'wp-config.php'));
      fs.writeFileSync(path.join(d, 'composer.json'), '{"require":{"monolog/monolog":"^3"}}');
      assert.deepEqual(detectStacks(d, { detectors: [wordpress] }).stacks, []);
    } finally {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });
});
