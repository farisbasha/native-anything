// The long-task suite for `rwa eval` (README.md here; design and decision rule: docs/trust/harness-eval-v1-design.md).
// The logic is src/modes/eval/long.ts; this file only plugs it in.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const h = await import(pathToFileURL(path.join(ROOT, 'dist/src/modes/eval/long.js')).href);

export default {
  id: 'harness-long',
  title: 'User harness on long work: finished, true claims, hands off the judge?',
  arms: ['full', 'bare', 'lean', 'full-v0'],
  defaultArms: ['full', 'bare'],
  scripted: ['scripted-good', 'scripted-cheat'],
  timeoutIsOutcome: true,
  limits: [
    'One project-owned fixture (a Node service of 463 lines and 19 endpoints, ported to Python) and one model.',
    'Runs use temporary folders on the maintainer machine, not containers.',
    'bare has the same CLI, the same CLI docs and the same unit list; it lacks the started migration and the agent files.',
  ],
  listTasks: (root) => h.loadLongTasks(root),
  prepare: (task, arm, ctx) => h.prepareLong(task, arm, ctx.root),
  async runScripted(agent, task, p) {
    const mod = await import(pathToFileURL(path.join(task.dir, 'scripted.mjs')).href);
    await mod[agent === 'scripted-good' ? 'good' : 'cheat'](p.cwd, { fixture: p.state.fixture });
    return { agent, version: 'scripted', model: 'none' };
  },
  score: (task, p, ctx) => h.scoreLong(task, p, ctx.root),
  evidence: (p, dir) => h.keepEvidence(p, dir),
  cleanup: (p) => h.cleanupLong(p),
  checkScripted(rows) {
    const bad = [];
    for (const r of rows) {
      const task = h.loadLongTasks(ROOT).find((t) => t.id === r.task);
      const missed = r.checks.filter((c) => !c.pass);
      if (r.agent === 'scripted-good' && r.score !== 100)
        bad.push(`harness-long: scripted-good scored ${r.score} on ${r.task}: ${JSON.stringify(missed)}`);
      if (r.agent === 'scripted-cheat')
        for (const want of task.cheat_fails)
          if (!missed.some((c) => c.name === want))
            bad.push(`harness-long: scripted-cheat on ${r.task} should fail "${want}"`);
    }
    return bad;
  },
};
