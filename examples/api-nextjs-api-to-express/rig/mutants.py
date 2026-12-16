#!/usr/bin/env python3
"""Seeded-defect check of the proof run: plant one defect at a time in the Express port, rebuild, run
`rwa prove api` and record whether the run caught it. Run on the Linux box next to rig.sh (needs `rwa` on PATH).
  python3 rig/mutants.py [--only id,id] > results/mutants.json
A defect that is NOT caught is as informative as one that is: see "expected miss"."""
import json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
EX = os.path.dirname(HERE)
ROOT = os.environ.get("RWA_NEXT_ROOT", os.path.expanduser("~/rwa-next"))
SRC = os.path.join(ROOT, "new", "src")
CONFIG = os.path.join(EX, "nextjs-vs-express.api.json")
RWA = os.environ.get("RWA_BIN", os.path.join(ROOT, "rwa", "node_modules", ".bin", "rwa"))

# id, file, old text, new text, what the defect is, expected to be caught
M = [
 ("baseline-unmodified", "lib/prisma.ts", "export const prisma", "export const prisma", "no defect (the run must stay green; a finding here is flakiness)", False),
 ("no-author-check-article-delete", "routes/articles.ts", "    if (article.authorId !== currentUser.id) return void forbidden(res);\n    try {\n      await prisma.article.delete", "    try {\n      await prisma.article.delete", "any user can delete any article", True),
 ("comment-hard-delete", "routes/comments.ts", "      await prisma.comment.update({\n        where: { article: { slug: req.params.slug }, id: req.params.commentId, authorId: currentUser.id },\n        data: { del: true },\n      });", "      await prisma.comment.deleteMany({ where: { article: { slug: req.params.slug }, id: req.params.commentId, authorId: currentUser.id } });", "comment deleted for real instead of soft delete", True),
 ("comment-delete-any-author", "routes/comments.ts", ", authorId: currentUser.id },\n        data: { del: true }", " },\n        data: { del: true }", "any logged-in user can delete someone else's comment", True),
 ("tags-not-stored", "routes/articles.ts", "          tagList: { create: tagCreates(tagList) },\n        },\n      });\n      ok(res, { article });", "        },\n      });\n      ok(res, { article });", "tags of a new article are dropped", True),
 ("password-stored-plain", "routes/users.ts", "const hashPassword = await bcrypt.hash(password, 10);", "const hashPassword = password;", "password stored without hashing", True),
 ("error-envelope", "lib/response.ts", "{ errors: errorMessages(err) }", "{ error: errorMessages(err) }", "error body key renamed", True),
 ("unauthorized-403", "lib/response.ts", "send(res, 401, { errors: ['Unauthorized'] })", "send(res, 403, { errors: ['Unauthorized'] })", "401 answered as 403", True),
 ("update-no-slug-required", "lib/validation.ts", "z.object({ slug: z.string({ required_error: 'Slug is required' }) })", "z.object({ slug: z.string().optional() })", "article update stops requiring slug (a quirk of the original)", True),
 ("unfollow-noop", "routes/profiles.ts", "    await prisma.user.update({\n      where: { id: currentUser.id },\n      data: {\n        following: { delete:", "    if (req.method === 'DELETE') return void ok(res, { profile: userMapper(followUser, false) });\n    await prisma.user.update({\n      where: { id: currentUser.id },\n      data: {\n        following: { delete:", "unfollow answers but does nothing", True),
 ("slug-suffix", "routes/articles.ts", "slugTitle = `${slugTitle}-${counter}`; // sic: suffixes accumulate (a-1, a-1-2)", "slugTitle = `${slugify(title)}-${counter}`;", "duplicate-title slug scheme differs (a-1-2 vs a-2)", True),
 ("favorite-twice-500", "routes/articles.ts", "    } catch (e) {\n      console.log(e);\n    }\n    ok(res, await getArticle(slug, currentUser.id));\n  }),\n);\n\narticles.delete(", "    } catch (e) {\n      throw e;\n    }\n    ok(res, await getArticle(slug, currentUser.id));\n  }),\n);\n\narticles.delete(", "favoriting twice now fails with 500", True),
 ("session-cookie-not-httponly", "lib/session.ts", "; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`,\n  );\n}\n\nexport function clearSessionCookie", "; SameSite=Lax${SECURE ? '; Secure' : ''}`,\n  );\n}\n\nexport function clearSessionCookie", "session cookie loses HttpOnly (cookie attributes are not compared)", False),
]

def sh(cmd, **kw):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True, **kw)

def main():
    only = None
    if "--only" in sys.argv: only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    out = []
    pristine = os.path.join(EX, "new", "src")
    for mid, f, old, new, what, expect in M:
        if only and mid not in only: continue
        shutil.rmtree(SRC); shutil.copytree(pristine, SRC)
        p = os.path.join(SRC, f); s = open(p).read()
        if old not in s:
            out.append({"id": mid, "error": "patch does not apply"}); print(mid, "PATCH DOES NOT APPLY", file=sys.stderr); continue
        open(p, "w").write(s.replace(old, new, 1))
        b = sh(f"bash {HERE}/dev.sh rebuild-new")
        if b.returncode: out.append({"id": mid, "error": "build failed", "log": b.stdout[-400:] + b.stderr[-400:]}); continue
        od = f"/tmp/mut-{mid}"; shutil.rmtree(od, ignore_errors=True)
        r = sh(f"{RWA} prove api --config {CONFIG} --out {od} --no-probes --noise-runs 0 --json", env={**os.environ, "RIG_DIR": EX, "PAIR_DIR": EX})
        try:
            fj = json.loads(r.stdout)
            findings = [x for x in fj["findings"] if not x.get("waiver") and not x.get("noise") and x.get("category") != "cascade"]
            caught = bool(findings)
            first = (findings[0].get("summary") or "") if findings else ""
            top = [x.get("summary", "") for x in findings[:4]]
        except Exception as e:
            caught, first, top = None, f"unreadable: {e}: {r.stdout[-200:]}{r.stderr[-200:]}", []
        out.append({"id": mid, "defect": what, "expectedCaught": expect, "caught": caught, "firstFinding": first, "findings": len(findings) if caught is not None else None, "top": top})
        print(mid, "caught" if caught else "MISSED", "|", first[:100], file=sys.stderr)
    shutil.rmtree(SRC); shutil.copytree(pristine, SRC)
    sh(f"bash {HERE}/dev.sh rebuild-new")
    json.dump({"schema": "rewrite-anything/seeded-defects@0", "pair": "nextjs->express", "mutants": out}, sys.stdout, indent=2)

main()
