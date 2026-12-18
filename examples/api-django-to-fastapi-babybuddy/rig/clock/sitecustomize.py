# Put on PYTHONPATH of BOTH sides (the original and the port) by rig.sh. Test setup only, the same file on both sides:
# - RWA_CLOCK=<ISO instant>: the clock stands still at that instant (time-machine, tick=False), so durations, "not in
#   the future" checks and default timestamps repeat from run to run;
# - RWA_SEED=<int>: random.seed() without an argument uses this seed instead of the operating system's entropy, so a
#   random default (a tag's colour) repeats too. Explicit seeds and the `secrets` module are untouched.
import os
import random

_seed = os.environ.get("RWA_SEED")
if _seed:
    _orig_seed = random.seed

    def _fixed_seed(a=None, version=2):
        _orig_seed(int(_seed) if a is None else a, version)

    random.seed = _fixed_seed
    random.seed()

_clock = os.environ.get("RWA_CLOCK")
if _clock:
    import time_machine

    time_machine.travel(_clock, tick=False).start()
