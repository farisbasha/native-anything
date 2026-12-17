# Shared by the mutants.sh of the web pack examples (sourced; needs $work, $RWA and the `verdict` function of the script).
# `rwa web compare --json` is written to a file, not piped: on Linux a pipe cut the output at 64 KB (process.exit before the pipe drained)
# and every structural verdict became "error" in the first hosted run of 18 December 2026.
verdict_of() { local f="$work/mutants/.compare.json"; node "$RWA" web compare "$@" --json > "$f" 2>/dev/null || true; verdict < "$f"; }
