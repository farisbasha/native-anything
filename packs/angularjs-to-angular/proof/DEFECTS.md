# Planted defects

The defects were written before the port, in [PREREG.md](PREREG.md) ("Pass criteria"): 18 rows, each with the state it touches
and the expected finding. They run after the port is final, one at a time in a copy of the port, through the same judge, with an
unchanged copy as the control (`examples/conduit/mutants.sh`, hosted by `web-mutants.yml`). This table is filled from that run.
