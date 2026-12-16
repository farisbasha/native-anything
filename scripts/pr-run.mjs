#!/usr/bin/env node
// The privileged half of the pull request workflows (label.yml, pr-evidence.yml, proof-request.yml). Each one is started by
// `workflow_run` when its unprivileged recorder (`*-record.yml`, a `pull_request` workflow with no token) finishes, and runs the
// DEFAULT branch's code only. The recorder's workflow file comes from the pull request itself, so everything it uploads is
// untrusted: the only thing read from its artifact is the pull request number, and that number must match the run's head
// commit through the API. Every other fact (changed files, base commit, labels, who added them) comes from the API.
//
//   node scripts/pr-run.mjs pr <artifact-dir>       prints ok=, number=, base=, head= lines for $GITHUB_OUTPUT
//   node scripts/pr-run.mjs consent <artifact-dir>  the same, plus the `run-proof` consent check; consumes the label
//   env: GH_TOKEN, GITHUB_REPOSITORY, HEAD_SHA, HEAD_REPO (workflow_run head), RUN_ACTOR, TRIGGERING_ACTOR (consent only)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const NUMBER_FILE = 'pr-number';
export const PROOF_LABEL = 'run-proof';
const WRITE_ROLES = new Set(['admin', 'maintain', 'write']);

/** Reads the pull request number from the recorder's artifact: one small regular file holding digits only. */
export function readNumber(dir) {
  const file = path.join(dir, NUMBER_FILE);
  let st;
  try {
    st = fs.lstatSync(file);
  } catch {
    throw new Error(`the artifact has no ${NUMBER_FILE} file`);
  }
  if (!st.isFile() || st.size > 32) throw new Error(`${NUMBER_FILE} is not a small regular file`);
  const text = fs.readFileSync(file, 'utf8').trim();
  if (!/^[1-9][0-9]{0,9}$/.test(text)) throw new Error(`${NUMBER_FILE} is not a pull request number`);
  return Number(text);
}

/** The pull request (from the API) must be open and its head must be the run's head commit and repository. */
export function checkPull(pull, headSha, headRepo) {
  if (!pull || typeof pull !== 'object') return 'no such pull request';
  if (pull.state !== 'open') return 'the pull request is not open';
  if (!/^[0-9a-f]{40}$/.test(headSha ?? '')) return 'the run has no head commit';
  if (pull.head?.sha !== headSha) return 'the pull request head is not the commit this run was recorded for (newer commits?)';
  // A fork pull request: the head repository is the contributor's fork (null when it was deleted), never this repository.
  // GitHub names are case-insensitive, so compare them that way.
  if (!headRepo || pull.head?.repo?.full_name?.toLowerCase() !== headRepo.toLowerCase())
    return 'the pull request head repository does not match the run';
  if (!/^[0-9a-f]{40}$/.test(pull.base?.sha ?? '')) return 'the pull request has no base commit';
  return '';
}

/** Whether a collaborator permission answer (GET /collaborators/{user}/permission) allows starting a proof. */
export function canWrite(answer) {
  return WRITE_ROLES.has(answer?.role_name) || answer?.permission === 'admin' || answer?.permission === 'write';
}

/**
 * The `run-proof` consent: the label is on the pull request now, the last person who added it has write access, that same
 * person triggered the recorded event (so a push by the author cannot ride on an earlier label), and whoever (re-)started the
 * run has write access too. `canWriteUser(login)` asks the API.
 */
export function checkConsent({ labels, events, runActor, triggeringActor }, canWriteUser) {
  if (!labels.includes(PROOF_LABEL)) return { ok: false, labeller: '', reason: `the ${PROOF_LABEL} label is not on the pull request` };
  const added = events.filter((e) => e?.event === 'labeled' && e?.label?.name === PROOF_LABEL);
  const labeller = added.at(-1)?.actor?.login ?? '';
  if (!labeller) return { ok: false, labeller, reason: `nobody is recorded as adding ${PROOF_LABEL}` };
  if (!canWriteUser(labeller)) return { ok: false, labeller, reason: `${labeller} has no write access, so the label is not a maintainer's consent` };
  if (runActor !== labeller) return { ok: false, labeller, reason: 'this run was not started by the label being added' };
  if (triggeringActor !== runActor && !canWriteUser(triggeringActor ?? ''))
    return { ok: false, labeller, reason: 'the run was re-run by someone without write access' };
  return { ok: true, labeller, reason: '' };
}

/** Whether this run may remove the label (and say why it did not run): only for a pull request bound to the run, by the labelling run. */
export function shouldConsume({ bad, labels, runActor, labeller }) {
  return !bad && labels.includes(PROOF_LABEL) && !!labeller && runActor === labeller;
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function out(o) {
  for (const [k, v] of Object.entries(o)) console.log(`${k}=${v}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [mode, dir] = process.argv.slice(2);
  const { GITHUB_REPOSITORY: repo, HEAD_SHA: headSha, HEAD_REPO: headRepo } = process.env;
  if (!['pr', 'consent'].includes(mode) || !dir || !repo) {
    console.error('usage: pr-run.mjs pr|consent <artifact-dir>   env: GH_TOKEN GITHUB_REPOSITORY HEAD_SHA HEAD_REPO');
    process.exit(2);
  }
  let n;
  try {
    n = readNumber(dir);
  } catch (e) {
    console.error(`skipped: ${e.message}`);
    out({ ok: false });
    process.exit(0);
  }
  const pull = JSON.parse(gh(['api', `repos/${repo}/pulls/${n}`]));
  const bad = checkPull(pull, headSha, headRepo);
  if (mode === 'pr') {
    if (bad) console.error(`skipped #${n}: ${bad}`);
    out(bad ? { ok: false } : { ok: true, number: n, base: pull.base.sha, head: headSha });
    process.exit(0);
  }
  // consent
  const labels = (pull.labels ?? []).map((l) => l.name);
  const events = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${repo}/issues/${n}/events?per_page=100`])).flat();
  const perms = new Map();
  const canWriteUser = (login) => {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(login)) return false;
    if (!perms.has(login)) {
      let answer;
      try {
        answer = JSON.parse(gh(['api', `repos/${repo}/collaborators/${login}/permission`]));
      } catch {
        answer = undefined;
      }
      perms.set(login, canWrite(answer));
    }
    return perms.get(login);
  };
  const c = checkConsent(
    { labels, events, runActor: process.env.RUN_ACTOR ?? '', triggeringActor: process.env.TRIGGERING_ACTOR ?? '' },
    canWriteUser,
  );
  const reason = bad || c.reason;
  // The label is consumed by the run its own adding started, before any proof starts: new commits need a new look. Nothing is
  // written unless the number is bound to this run (open, same head commit and repository), so a doctored artifact cannot
  // touch another pull request.
  if (shouldConsume({ bad, labels, runActor: process.env.RUN_ACTOR ?? '', labeller: c.labeller })) {
    gh(['api', '-X', 'DELETE', `repos/${repo}/issues/${n}/labels/${PROOF_LABEL}`, '--silent']);
    if (reason)
      gh([
        'pr',
        'comment',
        String(n),
        '--repo',
        repo,
        '--body',
        `Proof request not run: ${reason}. The \`${PROOF_LABEL}\` label was removed; a maintainer with write access reads the newest commits and adds it again.`,
      ]);
  }
  if (reason) console.error(`no proof for #${n}: ${reason}`);
  out(reason ? { ok: false } : { ok: true, number: n, base: pull.base.sha, head: headSha });
}
