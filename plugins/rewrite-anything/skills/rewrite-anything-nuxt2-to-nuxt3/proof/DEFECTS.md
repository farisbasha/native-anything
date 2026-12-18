# Planted defects

A proof that cannot fail proves nothing. Plant small, realistic bugs in a copy of the port, one at a time, run the
proof on each and write down what it found. Card: `harness/contrib/pack/4-prove.md`. The Result cell holds exactly `caught` or `missed`
(put counts and finding text below the table); a missed defect needs a reason in "Why missed". Keep every row, the missed ones too.

The twenty defects were fixed in [PREREG.md](PREREG.md) before the port. Pages: [examples/hackernews/mutants.sh](../examples/hackernews/mutants.sh)
(a control row first). Server routes: [rig/mutants.json](../../../examples/api-nuxt2-to-nuxt3/rig/mutants.json). This table is
filled from their hosted runs.
