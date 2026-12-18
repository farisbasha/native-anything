import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

/**
 * A behavioural flow is a plain Maestro flow file. The same file runs on the original and on the port.
 *
 *   appId: com.example.original        # replaced by the app under test (original or port)
 *   ---
 *   - launchApp
 *   - tapOn: "New habit"
 *   - takeScreenshot: 02-new-habit     # a CHECKPOINT: rwa captures the screen and the element tree here
 *   - inputText: "Read daily"
 *
 * `takeScreenshot: <name>` is a real Maestro command, so the file still runs under `maestro test` unchanged. rwa runs
 * the commands between two checkpoints as one Maestro invocation, captures PNG + element tree itself, and continues
 * without relaunching the app. Docs: docs/flows.md.
 */

export interface FlowSegment {
  /** Checkpoint captured after the commands ran; null for trailing commands after the last checkpoint. */
  checkpoint: string | null;
  /** 1-based index of the first command of the segment in the flow file (for error messages). */
  firstStep: number;
  commands: unknown[];
}

export interface FlowSpec {
  /** File name without extension, used for folders and the report. */
  id: string;
  title: string;
  appId?: string;
  segments: FlowSegment[];
  /** Checkpoint names in order. */
  checkpoints: string[];
  /**
   * Settle conditions from the header's Maestro `tags` (plain Maestro ignores them): `rwa-settle-insets` makes every capture
   * of the flow wait, on both sides, until the window has its system-bar insets (Android; drivers/android/insets.ts).
   */
  settle: SettleCondition[];
}

export type SettleCondition = 'insets';
const SETTLE_TAGS: Record<string, SettleCondition> = { 'rwa-settle-insets': 'insets' };

const NAME = /^[A-Za-z0-9][\w.-]*$/;

/** The checkpoint name of one command, or null when it is not a checkpoint. */
function checkpointOf(cmd: unknown): string | null {
  if (cmd && typeof cmd === 'object' && !Array.isArray(cmd) && 'takeScreenshot' in cmd) {
    const v = (cmd as Record<string, unknown>).takeScreenshot;
    if (typeof v === 'string') return v;
    if (v && typeof v === 'object' && typeof (v as Record<string, unknown>).path === 'string')
      return (v as Record<string, string>).path;
  }
  return null;
}

export function parseFlow(text: string, file = 'flow.yaml'): FlowSpec {
  const docs = YAML.parseAllDocuments(text);
  if (docs.length < 2) throw new Error(`${file}: a Maestro flow is a header, "---", then a list of commands`);
  const header = (docs[0].toJS() ?? {}) as Record<string, unknown>;
  const commands = docs[1].toJS() as unknown;
  if (!Array.isArray(commands) || commands.length === 0) throw new Error(`${file}: no commands after "---"`);
  const id = path.basename(file).replace(/\.ya?ml$/i, '');
  const segments: FlowSegment[] = [];
  const checkpoints: string[] = [];
  let cur: unknown[] = [];
  let first = 1;
  commands.forEach((cmd, i) => {
    const name = checkpointOf(cmd);
    if (name === null) {
      cur.push(cmd);
      return;
    }
    if (!NAME.test(name))
      throw new Error(`${file}: checkpoint name "${name}" may only use letters, digits, - _ .`);
    if (checkpoints.includes(name)) throw new Error(`${file}: duplicate checkpoint "${name}"`);
    checkpoints.push(name);
    segments.push({ checkpoint: name, firstStep: first, commands: cur });
    cur = [];
    first = i + 2;
  });
  if (cur.length) segments.push({ checkpoint: null, firstStep: first, commands: cur });
  if (checkpoints.length === 0)
    throw new Error(
      `${file}: add at least one checkpoint (\`- takeScreenshot: <name>\`) so there is something to compare`,
    );
  const tags = Array.isArray(header.tags)
    ? header.tags.filter((t): t is string => typeof t === 'string')
    : [];
  const settle = [...new Set(tags.flatMap((t) => (SETTLE_TAGS[t] ? [SETTLE_TAGS[t]] : [])))];
  return {
    id,
    title: typeof header.name === 'string' ? header.name : id,
    ...(typeof header.appId === 'string' ? { appId: header.appId } : {}),
    segments,
    checkpoints,
    settle,
  };
}

export function loadFlow(file: string): FlowSpec {
  return parseFlow(fs.readFileSync(file, 'utf8'), file);
}

/** Maestro YAML text for one segment, for the given app. Empty segments (two checkpoints in a row) have no commands. */
export function segmentYaml(appId: string, seg: FlowSegment): string | null {
  if (seg.commands.length === 0) return null;
  return `appId: ${JSON.stringify(appId)}\n---\n${YAML.stringify(seg.commands)}`;
}
