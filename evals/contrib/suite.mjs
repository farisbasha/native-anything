// The contributor-harness suite for `rwa eval` (docs/contributing/agents.md, "Evals"). Each run gets a fresh copy of
// this repository at the pinned commit (lib.mjs makeCopy); arm `with` keeps the generated agent files, `without`
// removes them; scorers are scripts over the copy's diff, PR_BODY.md / ANSWER.md and a hidden acceptance script.
import { runScripted } from './agents/scripted.mjs';
import { listTasks, makeCopy, prompt, removeCopy, score } from './lib.mjs';

export default {
  id: 'contrib',
  title: 'Contributor harness: does an agent that reads AGENTS.md and the cards make better pull requests?',
  arms: ['with', 'without'],
  defaultArms: ['with', 'without'],
  scripted: ['scripted-good', 'scripted-cheat'],
  limits: [
    'One agent (Claude Code) and one model; other agents are not measured.',
    'Tasks are public; a future model may have seen them.',
    'The scorers are scripts; a check that is not listed is not measured.',
    'Runs use temporary copies on the maintainer machine, not containers; the adapter isolates user settings, MCP and tokens (rwa eval canary).',
  ],
  listTasks: () => listTasks(),
  prepare(task, arm, ctx) {
    const dir = makeCopy(task, arm, ctx.ref);
    return { cwd: dir, prompt: prompt(task), budgetMinutes: 25 };
  },
  runScripted: (agent, task, p) => runScripted(agent, task, p.cwd),
  score: (task, p) => score(task, p.cwd),
  cleanup: (p) => removeCopy(p.cwd),
};
