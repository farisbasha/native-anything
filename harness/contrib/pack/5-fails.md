# Card: pack, step 5: when a proof fails

A failing state or request is information. Find out what it says before you change anything.

## contrib.pack.21 Measure before you change
- when: type=pack, step=prove
- level: must
- check: review

Open the finding: both sides' values, the board, the captures or responses, the logs. Write down the exact difference in numbers before any edit.
Do:    "port 16 dp lower; original row has 7 dp margin above the button".
Don't: change code because a state is red.
Why:   most fixes that start without a measurement fix the wrong thing.

## contrib.pack.22 One hypothesis, one change, one rerun
- when: type=pack, step=prove
- level: must
- check: review

State the cause you suspect, make the single change that tests it, rerun only that state or request. Log the hypothesis and the result in PORT-LOG.md. After three wrong hypotheses on one finding, stop and write it up as open.
Do:    keep a short list: hypothesis, change, result.
Don't: try variations in a loop until the number turns green.
Why:   guessing loops burn hours and leave fixes nobody can explain.

## contrib.pack.23 Never move the judge
- when: type=pack, step=prove
- level: must
- check: rwa pr ready

Never loosen a threshold, add a waiver to pass, or edit a comparator, driver or default. If you believe the judge is wrong, open a wrong-verdict issue with the run (kernel C5).
Do:    leave the state failing and say why in the README.
Don't: widen a tolerance "just for this pack".
Why:   a pass bought with a looser judge is not a pass.

## contrib.pack.24 A red result can still be a pull request
- when: type=pack, step=submit
- level: should
- check: rwa pack done <id>

When a finding stays open after honest work, submit it: the report as it is, the open finding in the README with what you tried, the pack experimental.
Do:    "2 of 14 states fail: font fallback, see PORT-LOG entry 9".
Don't: drop the failing states from PREREG.md.
Why:   an honest red result helps the next person; a hidden one misleads everyone.
