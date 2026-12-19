#!/usr/bin/env bash
# Plants the page defects pre-registered in ../../proof/PREREG-pages-api.md (PW1 to PW6), one at a time, into a copy of the port,
# builds each copy like build-port.sh, captures the states the defect touches with the proof's own capture.sh (both viewports,
# twice each, console and no-JavaScript checks as in web-proof.json) and judges them with the proof's own compare.sh against the
# original captured once by this script. A control row (the port unchanged) must pass; without it a "caught" may be a broken
# build. `dashboard-redirect` fails on the phone for the unchanged port (route announcer, mappings/what-the-check-sees.md check.01),
# so no row uses it. Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>     Needs Docker, git, node 22, Chrome.
# Result: <workdir>/mutants/results.tsv (defect, states, verdict, the failing results). Run by "Web seeded defects (hosted)".
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
export RWA="${RWA:?set RWA to dist/src/cli.js}"
port="$root/examples/api-nextjs-pages-to-app-router-pages-api/port"
mkdir -p "$work/mutants"
# A pair folder per run, next to this one: the scripts find the rig by their own path (../../../../examples/...).
sub="$here/../saas-starter-kit-pages-api-mutant"
cleanup() { rm -rf "$sub"; docker rm -f -v rwa-npapw-old rwa-npapw-new rwa-npapw-pg >/dev/null 2>&1 || true; }
trap cleanup EXIT
. "$root/scripts/web-proof/mutants-lib.sh" # defect_logs
subpair() { # <states...>: a copy of this folder whose flow keeps only these states
  rm -rf "$sub" && mkdir -p "$sub"
  cp "$here"/*.sh "$here/web-proof.json" "$sub/"
  node -e 'const fs=require("fs");const [src,dst,...want]=process.argv.slice(1);const f=JSON.parse(fs.readFileSync(src+"/flow.json"));
    f.states=f.states.filter(s=>want.includes(s.name));fs.writeFileSync(dst+"/flow.json",JSON.stringify(f,null,1));
    const p=JSON.parse(fs.readFileSync(dst+"/web-proof.json"));p.pageChecks.withoutJavaScript=p.pageChecks.withoutJavaScript.filter(s=>want.includes(s));
    fs.writeFileSync(dst+"/web-proof.json",JSON.stringify(p,null,1));' "$here" "$sub" "$@"
}

# The original, once: built from its pin and captured with the whole flow.
if [ ! -d "$work/original-captures" ]; then
  "$here/build-original.sh" "$work/original-dist" > "$work/build-original.log" 2>&1
  bash "$root/scripts/web-proof/capture.sh" "$here" "$work/original-dist" original "$work/original-captures" > "$work/capture-original.log" 2>&1
fi

: > "$work/mutants/results.tsv"
# mutate <name> "<states>" then pairs of: <file under port/> <text to find> <replacement> (each text must occur once)
mutate() {
  local name="$1" states="$2" dir="$work/mutants/$1"
  shift 2
  if [ -n "${ONLY:-}" ] && [[ " $ONLY " != *" $name "* ]]; then return 0; fi
  rm -rf "$dir" && mkdir -p "$dir/src"
  (cd "$port" && tar c --exclude=node_modules --exclude=.next .) | tar x -C "$dir/src"
  while [ $# -gt 0 ]; do
    python3 - "$dir/src/$1" "$2" "$3" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert s.count(a) == 1, f"pattern must occur once in {p}: {a!r} ({s.count(a)})"
open(p, "w").write(s.replace(a, b, 1))
PY
    shift 3
  done
  local verdict="error" failing=""
  # shellcheck disable=SC2086
  subpair $states
  docker rmi -f rwa-npapw-new >/dev/null 2>&1 || true
  if "$here/build-port.sh" "$dir/src" "$dir/dist" > "$dir/build.log" 2>&1 &&
    bash "$root/scripts/web-proof/capture.sh" "$sub" "$dir/dist" port "$dir/captures" > "$dir/capture.log" 2>&1 &&
    bash "$root/scripts/web-proof/compare.sh" "$sub" "$work/original-captures" "$dir/captures" "$dir/judge" > "$dir/judge.log" 2>&1; then
    read -r verdict failing < <(node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1]));
      const bad=r.results.filter(x=>x.status!=="pass").map(x=>x.id);console.log((r.summary.verdict==="pass"?"pass":"fail")+" "+(bad.join(",")||"-"))' "$dir/judge/proof-report.v0.json")
  fi
  rm -f "$dir/dist/port-image.tar.gz"
  [ "$verdict" = error ] && defect_logs "$dir"
  printf '%s\t%s\t%s\t%s\n' "$name" "$states" "$verdict" "$failing" | tee -a "$work/mutants/results.tsv"
}

A='app/layout.tsx'
# Pre-registered in ../../proof/PREREG-pages-api.md (PW1 to PW6).
mutate control-unchanged "landing login team-members team-settings audit-logs-member-denied account account-name-saved" \
  "$A" '<html lang="en" className="h-full" data-theme="boxyhq">' '<html lang="en" className="h-full" data-theme="boxyhq">'
mutate PW1-page-session-lost "account account-name-saved" \
  lib/session-app.ts "  return await getSession(req as any, res as any);" "  void getSession;
  void req;
  void res;

  return null as Awaited<ReturnType<typeof getSession>>;"
mutate PW2-server-access-check-dropped audit-logs-member-denied \
  'app/(account)/teams/[slug]/audit-logs/page.tsx' "    throwIfNotAllowed(teamMember, 'team_audit_log', 'read');" "    throwIfNotAllowed(teamMember, 'team', 'read');"
mutate PW3-members-reversed team-members \
  'pages/api/teams/[slug]/members.ts' "  const members = await getTeamMembers(teamMember.team.slug);" "  const members = (await getTeamMembers(teamMember.team.slug)).reverse();"
mutate PW4-team-name-dropped "team-settings" \
  'pages/api/teams/[slug]/index.ts' "  res.status(200).json({ data: team });" "  res.status(200).json({ data: { ...team, name: undefined } });"
mutate PW5-toaster-dropped "account-name-saved team-invite-sent join-existing-email" \
  app/providers.tsx "import { Toaster } from 'react-hot-toast';
" "" \
  app/providers.tsx "        <Toaster toastOptions={{ duration: 4000 }} />
" ""
mutate PW6-login-error-query-ignored "login login-wrong-password" \
  app/auth/login/login-page.tsx "  const error = searchParams?.get('error') as string;" "  const error = null as unknown as string;"
printf 'mutant\tstates\tverdict\tfailing\n'; cat "$work/mutants/results.tsv"
