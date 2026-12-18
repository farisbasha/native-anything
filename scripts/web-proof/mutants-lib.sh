# Shared by the mutants.sh of the web pack examples (sourced; needs $work, $name, $RWA and the `verdict` function of the script).
# `rwa web compare --json` is written to a file, not piped: on Linux a pipe cut the output at 64 KB (process.exit before the pipe drained)
# and every structural verdict became "error" in the first hosted run of 18 December 2026. The file is kept as cmp-<tag>.json next to the
# mutant's captures (the hosted workflow uploads them), so a verdict can be traced to the findings behind it.
verdict_of() { local tag=$1; shift; local f="$work/mutants/$name/cmp-$tag.json"; node "$RWA" web compare "$@" --json > "$f" 2>/dev/null || true; verdict < "$f"; }
