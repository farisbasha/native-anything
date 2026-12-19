---
when: phase=port|fix, area=http
level: must
check: G16
evidence: https://github.com/farisbasha/rewrite-anything/actions/runs/50352047504
---
# Headers: what WordPress sends and what Laravel adds by default

Measured on the original (noise run of API run 50352047504: WordPress 7.2 behind Apache, identical over two runs on all 1,272
addresses) against Laravel 13's defaults (`packs/symfony-to-laravel/mappings/http.md`, `packs/codeigniter-to-laravel/mappings/runtime.md`).

| id | WordPress | Laravel | Why |
|---|---|---|---|
| http.01 | no `Cache-Control` on a public page, feed, sitemap, media file or plain redirect | remove `Cache-Control` from the response in the outermost middleware | Symfony's header bag adds `no-cache, private` to every response without one: 1,141 answers would differ. |
| http.02 | `nocache_headers()` on a 404, on a redirect guessed from a 404 (`redirect_guess_404_permalink`) and on every answer about a password-protected post: `Cache-Control: no-cache, must-revalidate, max-age=0, no-store, private`, `Expires: Wed, 11 Jan 1984 05:00:00 GMT` | set both headers in the same places | 70 404s, 59 redirects and 2 answers of the protected post carry them. |
| http.03 | no cookie on any answer | register the site's routes without the `web` middleware group | the group sets a session cookie and `XSRF-TOKEN` on every answer. |
| http.04 | redirects are 301 with an empty body and an absolute `Location` on the site's own address | answer `response('', 301, ['Location' => ...])`, not `redirect()` | `redirect()` is 302 with an HTML body. |
| http.05 | `Vary: Accept-Encoding` and gzip on 200 HTML, RSS, XML and plain text, none on Atom, RDF, redirects, 404s and media; `Accept-Ranges: bytes` on media | serve the port with the same Apache and its stock mod_deflate types; let Apache serve `public/` files | both come from the web server, not from WordPress or Laravel. |
