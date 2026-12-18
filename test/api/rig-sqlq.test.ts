import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

// Every SQLite rig reads its database through rig/sqlq.py. A bcrypt hash stored as a BLOB (Flask-Bcrypt with
// SQLAlchemy LargeBinary) must come out as the hash text: printed as Python's b'...' the config's `bcrypt-cost`
// treatment cannot read the cost and compares only the length, so a port with a weaker cost passes (flask-to-axum
// PREREG amendment 1, the same bug found in flask-to-fastapi).
const repo = path.resolve(import.meta.dirname, '../../..');
const examples = path.join(repo, 'examples');
const scripts = fs
  .readdirSync(examples)
  .map((d) => path.join(examples, d, 'rig', 'sqlq.py'))
  .filter((f) => fs.existsSync(f));
const python = spawnSync('python3', ['-c', 'import sqlite3'], { encoding: 'utf8' }).status === 0;

describe('rig sqlq.py: SQLite rows as JSON', {
  skip: !python && 'python3 with sqlite3 is not installed',
}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-sqlq-'));
  const db = path.join(dir, 'x.db');
  const hash = '$2b$13$abcdefghijklmnopqrstuuJ5yJ3kq0xk4n0m6YgYqvOa3m0c3mJ2a';
  spawnSync(
    'python3',
    [
      '-c',
      `import sqlite3; c=sqlite3.connect(${JSON.stringify(db)}); c.execute("create table users(username text, password blob, pic blob)"); c.execute("insert into users values (?,?,?)", ("ann", ${JSON.stringify(hash)}.encode(), bytes([255, 0]))); c.commit()`,
    ],
    { encoding: 'utf8' },
  );
  it('finds the rigs', () => assert.ok(scripts.length >= 5, scripts.join(', ')));
  for (const s of scripts)
    it(`${path.relative(examples, s)} prints a BLOB bcrypt hash as its text`, () => {
      const r = spawnSync('python3', [s, db], {
        input: 'select username, password, pic from users',
        encoding: 'utf8',
      });
      assert.equal(r.status, 0, r.stderr);
      const [row] = JSON.parse(r.stdout);
      assert.equal(row.password, hash);
      assert.equal(row.username, 'ann');
      assert.equal(typeof row.pic, 'string');
    });
});
