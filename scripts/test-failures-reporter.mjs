// A node:test reporter that writes the failed tests (name, file, first line of the error) as JSON to its destination.
// scripts/test.mjs runs it next to the normal reporter and prints the list at the end of `npm test`.
export default async function* failures(source) {
  const failed = [];
  for await (const e of source) {
    if (e.type !== 'test:fail') continue;
    const err = e.data.details?.error;
    // a suite whose subtests failed is not a failure of its own: the subtests are listed
    if (err?.failureType === 'subtestsFailed') continue;
    const inner = err?.cause && typeof err.cause === 'object' ? err.cause : err;
    failed.push({
      name: e.data.name,
      nesting: e.data.nesting,
      file: e.data.file,
      line: e.data.line,
      message: String(inner?.message ?? err?.message ?? 'failed').trim(),
    });
  }
  yield JSON.stringify(failed);
}
