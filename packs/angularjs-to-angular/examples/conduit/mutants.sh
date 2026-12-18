#!/usr/bin/env bash
# Seeds the defects of PREREG.md ("Pass criteria"), one at a time, into a copy of the Angular port, captures the states each one
# touches with the proof's own flow steps, and checks whether the structural check, the pixel check with default thresholds and
# the strict pixel check (budget = the noise floor of the original) report it. A control row (the port unchanged, built and judged
# the same way) comes first: it must pass all three, so a "caught" is the defect and not the build.
# Reference: the original captured twice by gate.sh (<workdir>/original-captures/<device>), or captured here.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> [device]     Result: <workdir>/mutants/results.tsv
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
device="${2:-desktop-1280}"
PORT=${PORT:-18095}
export WEB_PROOF_API="http://127.0.0.1:$PORT" NG_CLI_ANALYTICS=false
orig="$work/original-captures/$device"
mkdir -p "$work/mutants"

# the flow of one mutant = the states of the proof's flow it names, unchanged
subflow() { node -e 'const f=require(process.argv[1]);const want=process.argv.slice(3);f.states=f.states.filter(s=>want.includes(s.name));require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$here/flow.json" "$@"; }

node "$here/mock-api/server.mjs" "$PORT" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  for run in a b; do
    for attempt in 1 2 3; do
      rm -rf "$orig/original-$run"
      node "$RWA" web capture "$work/original-dist" --flow "$here/flow.json" --device "$device" --out "$orig/original-$run" >/dev/null && break
      [ "$attempt" = 3 ] && exit 1
    done
  done
fi

# one install of the port's dependencies, shared by every mutant (a symlink, never copied)
base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist --exclude=.angular .) | tar x -C "$base"
  (cd "$base" && npm ci --silent --no-audit --no-fund)
fi

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}
. "$here/../../../../scripts/web-proof/mutants-lib.sh"

# mutant <name> "<states>": a fresh copy of the port; then `patch` it one or more times; then `judge`
name='' states='' dir=''
mutant() {
  name="$1" states="$2" dir="$work/mutants/$1"
  rm -rf "$dir" && mkdir -p "$dir/src-copy"
  (cd "$base" && tar c --exclude=node_modules --exclude=dist --exclude=.angular .) | tar x -C "$dir/src-copy"
}
patch() { # file, text to find (must occur), replacement (first occurrence)
  python3 - "$dir/src-copy/$1" "$2" "$3" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert a in s, f"pattern not found in {p}: {a!r}"
open(p, "w").write(s.replace(a, b, 1))
PY
}
judge() {
  if ! (cd "$dir/src-copy" && ln -s "$base/node_modules" node_modules && mkdir -p public && cp "$here/assets/main.css" public/main.css && npx ng build --define "RWA_API='$WEB_PROOF_API'" >"$dir/build.log" 2>&1); then
    printf '%s\t%s\tbuild-error\tbuild-error\tbuild-error\n' "$name" "$states" | tee -a "$work/mutants/results.tsv"
    return 0
  fi
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  for attempt in 1 2 3; do
    node "$RWA" web capture "$dir/src-copy/dist" --flow "$dir/flow.json" --device "$device" --out "$dir/out" >/dev/null 2>&1 && break
    [ "$attempt" = 3 ] && { printf '%s\t%s\terror\terror\terror\n' "$name" "$states" | tee -a "$work/mutants/results.tsv"; return 0; }
  done
  local s p q
  s=$(verdict_of s "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b")
  p=$(verdict_of p "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant)
  q=$(verdict_of q "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b")
  printf '%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}

A=src/app
: > "$work/mutants/results.tsv"
mutant control-unchanged "home editor-filled login-invalid"; judge
# ---- looks: a page load shows them
mutant text-changed home; patch $A/pages/home.html 'Global Feed
' 'Global Feeds
'; judge
mutant element-missing home; patch $A/components/article-preview.html '<span>Read more...</span>' ''; judge
mutant outline-class-swapped home; patch $A/components/favorite-btn.html '[class.btn-outline-primary]' '[class.btn-outline-secondary]'; judge
# one component compiled without its template's whitespace: the space between the heart and the count goes
mutant whitespace-removed home; patch $A/components/buttons.ts "templateUrl: './favorite-btn.html',
" "templateUrl: './favorite-btn.html',
  preserveWhitespaces: false,
"; judge
mutant nbsp-dropped home-signed-in; patch $A/layout/header.html '<i class="ion-compose"></i>&nbsp;New Article' '<i class="ion-compose"></i> New Article'; judge
# the error list through `keyvalue` with its default compare function: keys sorted, not the API's order
mutant errors-sorted register-invalid
patch $A/components/list-errors.html '@for (entry of entries(); track entry[0]) {' '@for (entry of errors() ?? {} | keyvalue; track entry.key) {'
patch $A/components/list-errors.html '@for (error of entry[1]; track $index) {' '@for (error of entry.value; track $index) {'
patch $A/components/list-errors.html '{{entry[0]}} {{error}}' '{{entry.key}} {{error}}'
patch $A/components/list-errors.ts "import { Component, computed, input } from '@angular/core';" "import { KeyValuePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';"
patch $A/components/list-errors.ts "  templateUrl: './list-errors.html'," "  templateUrl: './list-errors.html',
  imports: [KeyValuePipe],"
judge
# ---- behaviour: only a scripted step shows them
mutant enter-adds-no-tag editor-filled; patch $A/pages/editor.html '(keyup.enter)="addTag()"' '(keyup.space)="addTag()"'; judge
mutant page-offset-wrong home-page-2; patch $A/components/article-list.ts 'limit * (this.config.currentPage - 1)' 'limit * this.config.currentPage'; judge
mutant errors-not-shown login-invalid; patch $A/pages/auth.ts 'this.errors.set(errorsOf(err));' ''; judge
mutant favorite-no-redirect favorite-signed-out; patch $A/components/buttons.ts "    if (!this.user.current()) {
      this.router.navigateByUrl('/register');" "    if (!this.user.current()) {"; judge
mutant feed-without-token home-signed-in; patch $A/app.config.ts 'provideHttpClient(withInterceptors([authInterceptor]))' 'provideHttpClient()'; judge
mutant otherwise-missing unknown-route-deep; patch $A/routes.ts "      { path: '**', redirectTo: '' },
" ''; judge
mutant comment-box-kept article-signed-in-comment; patch $A/pages/article.ts 'this.commentForm.set(this.emptyForm());' 'this.commentForm.update((f) => ({ ...f, isSubmitting: false }));'; judge
mutant own-profile-missed profile-favorites-signed-in; patch $A/pages/profile.ts 'this.isUser = u ? u.username === this.profile().username : false;' 'this.isUser = false;'; judge
# routerLinkActive on the signed-out Home link without exact matching: `/` is a prefix of every address
mutant home-active-everywhere login; patch $A/layout/header.html 'routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"
          routerLink="/">' 'routerLinkActive="active"
          routerLink="/">'; judge
# the tags kept in plain fields set in the request callback: no signal tells change detection
mutant plain-field-not-signal home
patch $A/pages/home.ts 'protected tags = signal<string[] | undefined>(undefined);' 'protected tagsPlain: string[] | undefined = undefined;
  protected tags = () => this.tagsPlain;'
patch $A/pages/home.ts 'protected tagsLoaded = signal(false);' 'protected tagsLoadedPlain = false;
  protected tagsLoaded = () => this.tagsLoadedPlain;'
patch $A/pages/home.ts 'this.tagsLoaded.set(true);' 'this.tagsLoadedPlain = true;'
patch $A/pages/home.ts 'this.tags.set(tags);' 'this.tagsPlain = tags;'
judge
# the hidden error list removed with @if instead of hidden with the ng-hide class
mutant hidden-node-removed login
patch $A/components/list-errors.html '<ul class="error-messages" [class.ng-hide]="!errors()">' '@if (errors()) {<ul class="error-messages">'
patch $A/components/list-errors.html '</ul>
' '</ul>}
'
judge
# the article fetched by the page after it is drawn, not by the route's resolver
mutant resolver-to-fetch article
patch $A/routes.ts "title: 'Article', resolve: { article: articleResolver } }" "title: 'Article' }"
patch $A/pages/article.ts "import { CommentsService } from '../services/api.service';" "import { ArticlesService, CommentsService } from '../services/api.service';"
patch $A/pages/article.ts "readonly resolved = input.required<Article>({ alias: 'article' });" 'readonly slug = input.required<string>();
  protected loaded = signal<Article | undefined>(undefined);
  private articlesService = inject(ArticlesService);'
patch $A/pages/article.ts 'protected article = linkedSignal(() => this.resolved());' 'protected article = linkedSignal(() => this.loaded() as Article);'
patch $A/pages/article.ts '  ngOnInit() {
    this.body' '  async ngOnInit() {
    this.loaded.set(await this.articlesService.get(this.slug()));
    this.body'
patch $A/pages/article.html '<div class="article-page">' '@if (loaded()) {<div class="article-page">'
patch $A/pages/article.html '



</div>
' '



</div>}
'
judge
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\n'; cat "$work/mutants/results.tsv"
