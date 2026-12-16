// Stand-in for the rwa CLI in MCP tests: scripted output, no simulator.
const a = process.argv.slice(2);
const log = (s) => process.stderr.write(`${s}\n`);
if (a[0] === 'parity' && a[1] === 'api') {
  log('replaying corpus');
  console.log(
    JSON.stringify({
      verdict: 'fail',
      totals: { requests: 3, findings: { high: 1, medium: 1, low: 0 } },
      noiseFloor: { runs: 1, total: 3, differing: 0 },
      howToLoop: 'Fix in order.',
      findings: [
        { id: 'a:b:medium', severity: 'medium', area: 'response', summary: 'm', fixHint: 'fix m' },
        { id: 'a:b:high', severity: 'high', area: 'db', summary: 'h', fixHint: 'fix h' },
        { id: 'a:b:noise', severity: 'high', area: 'db', summary: 'n', fixHint: 'x', noise: true },
      ],
    }),
  );
  process.exit(2);
} else if (a[0] === 'parity') {
  const screen = a[1];
  if (screen === 'slow') {
    log('capturing');
    setInterval(() => {}, 1000);
  } else {
    log(`building ${a.includes('--no-build') ? '(skipped)' : 'native app'}`);
    const status = screen === 'bad' ? 'fail' : 'pass';
    console.log(
      JSON.stringify([
        {
          screen,
          iteration: 1,
          status,
          reasons: status === 'pass' ? [] : ['ink 91% < 98.5%'],
          pixel: { inkMatch: status === 'pass' ? 99.1 : 91 },
          offsets: [],
          frames: null,
        },
      ]),
    );
    process.exit(status === 'pass' ? 0 : 2);
  }
} else if (a[0] === 'waivers') {
  console.log(JSON.stringify({ pass: true, rows: [] }));
} else process.exit(1);
