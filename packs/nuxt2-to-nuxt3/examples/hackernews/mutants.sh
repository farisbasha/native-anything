#!/usr/bin/env bash
# Plants the page defects pre-registered in ../../proof/PREREG.md one at a time, into a copy of the Nuxt 3 port,
# builds each copy like build-port.sh, captures the states the defect touches with the proof's own capture.sh (both viewports,
# twice each, console and no-JavaScript checks as in web-proof.json) and judges them with the proof's own compare.sh against the
# original captured once by this script. A control row (the port unchanged) must pass; without it a "caught" may be a broken
# build. The defects of the server routes are in examples/api-nuxt2-to-nuxt3/rig/mutants.json (API proof). Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>     Needs Docker, git, node 22, Chrome.
# Result: <workdir>/mutants/results.tsv (defect, states, verdict, the failing results). Run by "Web seeded defects (hosted)".
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
export RWA="${RWA:?set RWA to dist/src/cli.js}"
port="$root/examples/api-nuxt2-to-nuxt3/port"
mkdir -p "$work/mutants"
# A pair folder per run, next to this one: the scripts find the rig by their own path (../../../../examples/...).
sub="$here/../hackernews-mutant"
cleanup() { rm -rf "$sub"; docker rm -f -v rwa-n23w-old rwa-n23w-new rwa-n23w-mock >/dev/null 2>&1 || true; }
trap cleanup EXIT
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
  (cd "$port" && tar c --exclude=node_modules --exclude=.nuxt --exclude=.output .) | tar x -C "$dir/src"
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
  docker rmi -f rwa-n23w-new >/dev/null 2>&1 || true
  if "$here/build-port.sh" "$dir/src" "$dir/dist" > "$dir/build.log" 2>&1 &&
    bash "$root/scripts/web-proof/capture.sh" "$sub" "$dir/dist" port "$dir/captures" > "$dir/capture.log" 2>&1 &&
    bash "$root/scripts/web-proof/compare.sh" "$sub" "$work/original-captures" "$dir/captures" "$dir/judge" > "$dir/judge.log" 2>&1; then
    read -r verdict failing < <(node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1]));
      const bad=r.results.filter(x=>x.status!=="pass").map(x=>x.id);console.log((r.summary.verdict==="pass"?"pass":"fail")+" "+(bad.join(",")||"-"))' "$dir/judge/proof-report.v0.json")
  fi
  rm -f "$dir/dist/port-image.tar.gz"
  printf '%s\t%s\t%s\t%s\n' "$name" "$states" "$verdict" "$failing" | tee -a "$work/mutants/results.tsv"
}

F='pages/[feed]/[[page]].vue'
mutate control-unchanged "root-redirect news newest invalid-feed news-out-of-range item item-collapse item-from-list jobs user logo-home show-empty" \
  nuxt.config.ts "  telemetry: false," "  telemetry: false,"
mutate ssr-data-skipped news \
  "$F" "() => load().then(() => true))" "() => load().then(() => true), { server: false })"
mutate validate-dropped invalid-feed \
  "$F" "    validFeeds.includes(route.params.feed) ||" "    true ||"
mutate index-redirect-dropped "root-redirect logo-home" \
  pages/index.vue "  middleware: [() => navigateTo('/' + validFeeds[0])]," "  middleware: [],"
mutate page-offset-fixed "news show-empty" \
  server/utils/hn.js "    Number(page) * 10,
    Number(page) * 10 + 10," "    (Number(page) - 1) * 10,
    (Number(page) - 1) * 10 + 10,"
mutate out-of-range-kept news-out-of-range \
  "$F" "  if (to <= 0 || to > maxPage.value) {" "  if (to <= 0) {"
mutate host-keeps-www news \
  utils/filters.js "  if (parts[0] === 'www') {
    parts.shift()
  }
" ""
mutate timeago-singular news \
  utils/filters.js "  return time + label + 's'" "  return time + label"
mutate toggle-dead item-collapse \
  components/Comment.vue '<a @click="open = !open">' '<a @click="open = open">'
mutate deleted-comment-shown item \
  components/Comment.vue '<li v-if="comment && comment.user" class="comment">' '<li v-if="comment" class="comment">'
mutate job-meta-shown jobs \
  components/Item.vue "<span v-if=\"item.type !== 'job'\" class=\"by\">" '<span class="by">' \
  components/Item.vue "<span v-if=\"item.type !== 'job'\" class=\"comments-link\">" '<span class="comments-link">'
mutate active-class-nuxt2 news \
  layouts/default.vue "    &.router-link-active, &.nuxt-link-active {" "    &.nuxt-link-active {"
mutate feed-watch-dropped newest \
  "$F" "watch(feed, () => load())
" ""
mutate comments-one-level item \
  components/Comment.vue '      <CommentItem v-for="childComment in comment.comments" :key="childComment.id" :comment="childComment" />
' ""
mutate user-client-only user \
  nuxt.config.ts "  telemetry: false," "  telemetry: false,
  routeRules: { '/user/**': { ssr: false } },"
mutate lazy-nav-awaited item-from-list \
  stores/hn.js "        Object.assign({ id, loading: true, comments: [] }, this.items[id])," "        Object.assign({ id, loading: true, comments: [] }, this.items[id]),
        false,"
mutate title-template-dropped news \
  nuxt.config.ts "      titleTemplate: 'Nuxt HN | %s',
" ""
printf 'mutant\tstates\tverdict\tfailing\n'; cat "$work/mutants/results.tsv"
