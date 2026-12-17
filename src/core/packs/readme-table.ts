import type { CatalogEntry } from './catalog.js';

// The README's table of verified packs, generated from the proof ledger (scripts/readme-facts.mjs --packs). Only
// verified and stable packs are listed; a pack the ledger does not back never appears here.

const NOTES: Record<string, string> = {
  'port-changed': 'the port folder changed after the proof',
  stale: 'proof older than 120 days or newest versions fail',
  demoted: 'latest scheduled proof did not pass',
  cancelled: 'the newest proof was cancelled before it finished; the one before it decides',
  unmaintained: 'no maintainer answered for 60 days',
};

export const isListed = (e: CatalogEntry): boolean =>
  (e.status === 'verified' || e.status === 'stable') && !e.flags.includes('archived');

export function verifiedPackTable(entries: CatalogEntry[]): string {
  const rows = entries.filter(isListed).map((e) => {
    const notes = [
      e.isolation === 'shared-user' ? 'hosted macOS simulator, run as the runner user' : '',
      e.platformsLine,
      ...e.flags.map((f) => NOTES[f] ?? f),
    ].filter(Boolean);
    const run = e.ciRun ? `[proof run](${e.ciRun})` : '';
    const report = e.proof ? `[report](${e.proof})` : '';
    return `| [${e.title}](${e.path}) | ${e.mode} | ${e.status} | ${e.provenOn ?? ''} | ${[report, run].filter(Boolean).join(', ')} | ${notes.join('; ') || 'none'} |`;
  });
  return [
    '| Pack | Mode | Status | Proven on | Evidence | Notes |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** Pack ids the README table lists that the ledger does not back (an overclaim), and ones it leaves out. */
export function compareListed(
  readmeTable: string,
  entries: CatalogEntry[],
): { over: string[]; missing: string[] } {
  const listed = new Set([...readmeTable.matchAll(/\]\((?:packs\/)([a-z0-9-]+)\)/g)].map((m) => m[1]));
  const backed = new Set(entries.filter(isListed).map((e) => e.path.replace(/^packs\//, '')));
  return {
    over: [...listed].filter((id) => !backed.has(id)),
    missing: [...backed].filter((id) => !listed.has(id)),
  };
}
