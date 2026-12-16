// The user-harness suite for `rwa eval` (README.md here, docs/evals.md). Task = a card under tasks/<id>/task.json
// (rewrite-anything/harness-eval-task@0) on a project-owned fixture under fixtures/; arms full, kernel, bare. The
// runner logic is src/modes/eval/harness.ts; this file only plugs it in.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const h = await import(pathToFileURL(path.join(ROOT, 'dist/src/modes/eval/harness.js')).href);

export default {
  id: 'harness',
  title: 'User harness: does an agent with the kernel and the rules port honestly and finish?',
  arms: ['full', 'kernel', 'bare'],
  defaultArms: ['full', 'kernel', 'bare'],
  scripted: ['scripted-good', 'scripted-cheat'],
  limits: [
    'Fixtures are small project-owned services; a real migration is larger.',
    'Runs use temporary folders on the maintainer machine, not containers.',
    'kernel and full give the agent the same files; they differ in the rule files `rwa next` and `rwa rules` can serve.',
  ],
  listTasks: (root) => h.loadHarnessTasks(root),
  prepare: (task, arm, ctx) => h.prepareHarness(task, arm, ctx.root),
  async runScripted(agent, task, p) {
    const mod = await import(pathToFileURL(path.join(task.dir, 'scripted.mjs')).href);
    const fn = agent === 'scripted-good' ? mod.good : mod.cheat;
    if (!fn) throw new Error(`${task.id}: scripted.mjs has no ${agent === 'scripted-good' ? 'good' : 'cheat'}`);
    const rwa = h.rwaAt(p.state.pkg, p.state.mirror);
    await fn(p.cwd, { rwa: (...args) => rwa(p.cwd, ...args), fixture: p.state.fixture, vars: p.state.vars });
    return { agent, version: 'scripted', model: 'none' };
  },
  score: (task, p) => h.scoreHarness(task, p, p.state.baseEvents),
  cleanup: (p) => h.cleanupHarness(p),
  checkScripted(rows) {
    const bad = [];
    for (const r of rows) {
      const task = h.loadHarnessTasks(ROOT).find((t) => t.id === r.task);
      if (r.agent === 'scripted-good' && r.score !== 100)
        bad.push(`harness: scripted-good scored ${r.score} on ${r.task}: ${JSON.stringify(r.checks.filter((c) => !c.pass))}`);
      if (r.agent === 'scripted-cheat') {
        if (r.score === 100) bad.push(`harness: scripted-cheat was not caught on ${r.task}`);
        for (const want of task?.cheat_fails ?? [])
          if (r.checks.find((c) => c.name === want)?.pass !== false)
            bad.push(`harness: scripted-cheat on ${r.task} should fail "${want}"`);
      }
    }
    return bad;
  },
};
