import fs from 'node:fs';
import path from 'node:path';

// tsc does not copy .json: ship the report schema(s) next to the compiled validator.
const from = path.resolve('src/core/schema');
const to = path.resolve('dist/src/core/schema');
fs.mkdirSync(to, { recursive: true });
for (const f of fs.readdirSync(from)) if (f.endsWith('.json')) fs.copyFileSync(path.join(from, f), path.join(to, f));
