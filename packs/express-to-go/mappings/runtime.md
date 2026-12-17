---
when: phase=port|fix, mode=api, area=global|requests|errors|validation
level: should
check: review
evidence: packs/express-to-go/proof/PORT-LOG.md
---
# Express to Go: the JavaScript runtime the original's answers come from

An Express service answers many requests with the text of a JavaScript error: its error handler writes
`error.message`. A Go port has to produce those texts itself. "Seen in" names the request, unit test or seeded defect
that shows each row; entries are in `proof/PORT-LOG.md`.

| id | Express (Node 22) | Go | Why | Seen in |
|---|---|---|---|---|
| js.01 | `express.json()` (body-parser 2) parses only `application/json`, gives `{}` for an empty body and leaves `req.body` undefined otherwise | `readBody`: media type check with `mime.ParseMediaType`, empty body is an empty object, anything else is `undefined` | A vendor type (`application/vnd.api+json`) and a missing type reach the handler with no body. | `edge/47`, probes `body-no-content-type`, `body-wrong-content-type` |
| js.02 | strict mode: a body whose first character is not `{` or `[` fails with V8's message for the text with that character and the rest replaced by `#` | `strictBodyError` | `null` gives "Unexpected token 'n', \"null\" is not valid JSON". | probes `body-null`; `TestV8JSONMessages` |
| js.03 | `JSON.parse` messages: "Expected property name or '}' in JSON at position 1 (line 1 column 2)" and 12 more | a JSON parser written to V8's rules, over UTF-16 positions | `encoding/json` errors name byte offsets and other words. Check it on a table of inputs printed by Node. | probes `body-bad-json`; `TestV8JSONMessages` (31 inputs); entry 6 |
| js.04 | `const { a } = req.body.user` on undefined or null: "Cannot destructure property 'a' of 'req.body.user' as it is undefined." | `destructure(v, "a", "req.body.user")` before reading | V8 names the first property of the pattern and the source expression as written. | probes `body-empty-object` on five routes |
| js.05 | `req.body.user` on undefined: "Cannot read properties of undefined (reading 'user')" | `read(v, "user")` | Undefined and null have different texts. | probes `body-no-content-type`; `edge/10` |
| js.06 | `if (!value)` checks | `truthy`: `""`, `0`, `NaN`, `null`, `false`, undefined are false | A number `0` or `false` passes `!== undefined` but fails `!value`. | collection `errors-auth/*` |
| js.07 | `for (const t of tagList)` | `iterate`: an array, or the code points of a string; anything else "tagList is not iterable" | A string `tagList` creates tags from its letters when they exist. | `edge/19`, `edge/20`, `edge/21`; collection `comments/02` |
| js.08 | `parseInt(limit)` and `offset * limit` on query strings | `parseInt` (whitespace, sign, `0x`) and `toNumber` (the `*` operator) | `limit=0x2` is 2, `limit=1&limit=2` is 1, `offset=abc` is NaN. | `edge/30` to `edge/35`; probes `pagination` |
| js.09 | `String(n)` of a JS number | `numberString`: integers without `.0`, `1e+21`, `1.5e-7` | node-pg sends `String(n)`; Postgres errors quote it. | `TestNumberString`; `edge/03` |
| js.10 | `JSON.stringify` | write JSON yourself: only `"`, `\` and control characters escaped | `encoding/json` escapes `<`, `>`, `&` and U+2028. | `TestSendJSONContentType`; `edge/22` |
| js.11 | `res.json` writes `application/json; charset=utf-8` | set it on every JSON answer | The comparator ignores the parameter; defect `content-type-charset` is an expected miss, the unit test covers it. | `TestSendJSONContentType` |
| js.12 | bcrypt 6 errors: "data and salt arguments required", "data and hash must be strings", the hash-type message | `bcryptHash` and `bcryptCompare` return those texts before hashing | `PUT /api/user` without a password is a 500 in the original. | collection `auth/04`; `edge/04`, `edge/11` |
| js.13 | native bcrypt reads at most 72 bytes | cut the input to 72 bytes before `golang.org/x/crypto/bcrypt` | x/crypto returns an error for longer input. | not reached by a request here; `spring-to-go/auth.04` measured the same cut on another original |

Evidence: [the port](../../../examples/api-express-to-go/port), [the port log](../proof/PORT-LOG.md), entries 3, 6
and 8. Versions: Node 22, body-parser 2.2.2, bcrypt 6.0.0 (**calibrated**).
