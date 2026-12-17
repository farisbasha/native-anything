import fs from 'node:fs';
import path from 'node:path';

import type { PageMessage } from './drivers/web/capture.js';
import { PAGE_SCHEMA } from './drivers/web/flow.js';

/**
 * The console check of a web pair: the port may not report an uncaught exception or a console error that the original does not
 * report in the same state. A hydration mismatch is the case it exists for: React repairs the page, so the settled screenshot and
 * the element tree look right, and in a production build the only trace is a minified error ("Minified React error #418").
 */
export interface ConsoleState {
  verdict: 'pass' | 'fail';
  reasons: string[];
  /** Messages of the port that the original has too (not failures). */
  shared: number;
}
export interface ConsoleReport {
  schema: 'rwa.web-console-report.v0';
  states: Record<string, ConsoleState>;
}

/** React's recoverable hydration errors by number (react.dev/errors): thrown by production builds without their words. */
const HYDRATION = /Minified React error #(418|419|421|422|423|425)\b|hydrat/i;

/** One line, without stack and without the hash a bundler puts in a file name. */
const firstLine = (t: string) => t.split('\n')[0].trim().slice(0, 300);

function readLog(dir: string, state: string): PageMessage[] | undefined {
  const f = path.join(dir, `${state}.page.json`);
  if (!fs.existsSync(f)) return undefined;
  const j = JSON.parse(fs.readFileSync(f, 'utf8')) as { schema?: string; messages?: PageMessage[] };
  return j.schema === PAGE_SCHEMA && Array.isArray(j.messages) ? j.messages : undefined;
}

/** `portDirs`: every capture of the port; a message in any of them counts. A state without a log on either side fails. */
export function consoleReport(refDir: string, portDirs: string[], states: string[]): ConsoleReport {
  const out: Record<string, ConsoleState> = {};
  for (const state of states) {
    const ref = readLog(refDir, state);
    const reasons: string[] = [];
    let shared = 0;
    if (!ref) reasons.push(`no console log of the original (${state}.page.json)`);
    const known = new Set((ref ?? []).map((m) => firstLine(m.text)));
    for (const dir of portDirs) {
      const log = readLog(dir, state);
      if (!log) {
        reasons.push(`no console log of the port in ${path.basename(dir)} (${state}.page.json)`);
        continue;
      }
      for (const m of log) {
        const line = firstLine(m.text);
        if (known.has(line)) {
          shared++;
          continue;
        }
        const what = HYDRATION.test(m.text)
          ? 'hydration error'
          : m.kind === 'exception'
            ? 'uncaught exception'
            : 'console error';
        const r = `${what}: ${line}`;
        if (!reasons.includes(r)) reasons.push(r);
      }
    }
    out[state] = { verdict: reasons.length ? 'fail' : 'pass', reasons, shared };
  }
  return { schema: 'rwa.web-console-report.v0', states: out };
}
