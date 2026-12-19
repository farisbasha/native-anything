# Shared by the mutants.sh of the web pack examples (sourced; needs $work, $name, $RWA and the `verdict` function of the script).
# `rwa web compare --json` is written to a file, not piped: on Linux a pipe cut the output at 64 KB (process.exit before the pipe drained)
# and every structural verdict became "error" in the first hosted run of 18 December 2026. The file is kept as cmp-<tag>.json next to the
# mutant's captures (the hosted workflow uploads them), so a verdict can be traced to the findings behind it.
verdict_of() { local tag=$1; shift; local f="$work/mutants/$name/cmp-$tag.json"; node "$RWA" web compare "$@" --json > "$f" 2>/dev/null || true; verdict < "$f"; }

# The worst of several verdicts of one check (one per viewport): fail > error > blank > pass. `blank` (only the port's page did not
# render, #696) is kept: dropping it to pass scored a defect that blanked every nested page as missed (cra-to-vite relative-base).
worst() { case " $* " in *" fail "*) echo fail ;; *" error "*) echo error ;; *" blank "*) echo blank ;; *) echo pass ;; esac; }

# A defect whose port did not build, capture or judge is scored `error`, and only results.tsv, cmp-*.json and the run's own log are
# uploaded, so the reason was lost (nextjs-pages-to-app-router PW1, runs 50408822777 and 50423521024). `defect_logs <dir>` prints the
# last lines of the step logs a mutate() leaves in <dir> (build.log, capture.log, judge.log) to stdout, which the workflow keeps in
# mutants.log. Lines are cut at 400 characters; a missing log is skipped.
defect_logs() {
  local dir=$1 n=${2:-80} f
  for f in build capture judge; do
    [ -s "$dir/$f.log" ] || continue
    echo "----- $(basename "$dir"): last $n lines of $f.log -----"
    tail -n "$n" "$dir/$f.log" | cut -c1-400
  done
}
