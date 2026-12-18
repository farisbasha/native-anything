#!/usr/bin/env python3
"""Writes <pack>/proof/DEFECTS.md of a web pack from the results.tsv of web-mutants.yml and a small JSON of descriptions.
usage: defects-md.py <results.tsv> <desc.json> <out.md>
desc.json: {title, intro_extra, run, how, rows: {id: {defect, where, miss?: reason}}}
A row is caught when any of the three checks (structure, default pixel, strict pixel) fails on a loaded page; a miss needs a reason.
A row whose build failed ("build-failed") or that the harness could not judge (a check printed "error": a capture missing, the
original's page not loading) is an error: never caught, never missed, and left out of the judged count. A row whose port page did not
render although both sides were captured and the original loaded (a check printed "blank") is caught when the clean control rendered
those states (it passes every check): the defect broke the page a visitor sees. It is an error next to any "error" cell."""
import json, sys

tsv, desc, out = sys.argv[1:4]
d = json.load(open(desc))
res = {}
for line in open(tsv):
    p = line.rstrip("\n").split("\t")
    if len(p) >= 4:
        res[p[0]] = p[1:]
ctl = res["control-unmodified"]
assert ctl == ["pass", "pass", "pass"], f"the control is not clean: {ctl}"
rows, caught = [], 0
errors = 0
for rid, r in d["rows"].items():
    s, p, q = (res[rid] + ["", "", ""])[:3]
    if "blank" in (s, p, q) and "error" not in (s, p, q) and s != "build-failed":
        # the control rendered every state (asserted above), so the defect made the page blank: caught
        caught += 1
        rows.append(f"| {rid} | {r['defect']} | {r['where']} | {s} | {p} | {q} | caught | (the page did not render) |")
        continue
    if s == "build-failed" or "error" in (s, p, q):
        errors += 1
        why = "the build failed" if s == "build-failed" else "the page did not load (a state was not captured), so nothing was judged"
        rows.append(f"| {rid} | {r['defect']} | {r['where']} | {s} | {p} | {q} | error | {why} |")
        continue
    hit = "fail" in (s, p, q)
    caught += hit
    if not hit:
        assert r.get("miss"), f"{rid}: a miss needs a reason"
    rows.append(f"| {rid} | {r['defect']} | {r['where']} | {s} | {p} | {q} | {'caught' if hit else 'missed'} | {'' if hit else r['miss']} |")
judged = len(d["rows"]) - errors
text = f"""# Planted defects: {d['title']}

{len(d['rows'])} defects, each planted alone in a fresh copy of the port, built like the port, captured with the proof's own `rwa web capture`
and judged against the original captured twice: **structure** (the element tree), **pixel** with the default thresholds (`--tolerant`), and
**strict pixel** (budget = the noise floor of the original). "Caught" = at least one check fails a state. The list was committed before the
first run and no defect, threshold or tolerance was changed after a result. A control row comes first: the port unchanged, built and judged
the same way, passes all three checks, so a "caught" is the defect and not the build.

| Id | Defect | Where | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|---|---|
| control-unmodified | the port as it is | (none) | {ctl[0]} | {ctl[1]} | {ctl[2]} | clean | |
{chr(10).join(rows)}

**{caught} of {judged} judged defects caught.**{f' {errors} not judged (error: the build failed or the page did not load).' if errors else ''}

{d.get('notes','')}
How it ran: {d['how']}
"""
open(out, "w").write(text)
print(f"{caught}/{judged} caught, {errors} errors")
