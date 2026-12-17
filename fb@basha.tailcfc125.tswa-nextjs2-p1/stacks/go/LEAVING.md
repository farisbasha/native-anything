---
when: phase=plan|port|fix
evidence: examples/api-realworld/results/gin-vs-flask/findings.json
---
# Go (Gin, Echo, Fiber and net/http): leaving (the original is Go)

Behaviour these frameworks give for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the router's own 404 and 405
- level: must
- check: G16

Gin and net/http answer an unknown route with `404 page not found` as plain text. Gin answers a wrong method with
the same 404 unless `HandleMethodNotAllowed` is set; Go 1.22 method patterns answer 405 with `Allow`. Echo answers
JSON `{"message":"Not Found"}`. Read Fiber's answers from the original.
Do: port the status, content type and body of each (the Gin 404 is in gin-vs-flask/findings.json).
Don't: answer the target's JSON 404 where the original answers plain text.

## keep.02 Keep the JSON that encoding/json writes
- level: must
- check: G16

A field without a tag keeps its Go name (`ID`). `omitempty` drops zero values (`0`, `""`, `false`, nil). A nil slice
is `null`, an empty one `[]`. `time.Time` is RFC 3339 with trailing zeros of the fraction dropped.
Do: read every struct tag of a response type before writing the port's serializer.
Don't: write `[]` where the original writes `null`, or the reverse.

## keep.03 Keep trailing slash handling
- level: should
- check: review

Gin redirects `/users/` to `/users` (301 for GET, 307 otherwise) when `RedirectTrailingSlash` is on, the default.
net/http redirects `/items` to `/items/` when only the subtree pattern exists. Fiber matches both unless
`StrictRouting` is set. Echo does neither without middleware.

## keep.04 Keep the answer to a panic or a returned error
- level: should
- check: review

`gin.Default()` includes Recovery: a panic is a 500 with no body. Echo and Fiber pass returned errors to
`HTTPErrorHandler` and `ErrorHandler`. Read the handler, or the default's answer in the original, before porting.

## keep.05 Keep binding and validator messages
- level: should
- check: review

When a handler returns `err.Error()` from `ShouldBindJSON` or `Bind`, the validator's message is the body. Copy it.
