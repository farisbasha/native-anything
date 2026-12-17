# Snippets

Shapes to copy into your own `nextjs-vs-express.api.json`. They come from the sample config.

## Session-cookie login (NextAuth credentials)

```json
{ "id": "auth/csrf-alice", "method": "GET", "path": "/api/auth/csrf",
  "captures": [ { "var": "csrf_alice", "from": "body.csrfToken" },
                { "var": "ck_alice", "from": "cookie.next-auth.csrf-token" } ] },
{ "id": "auth/login-alice", "method": "POST", "path": "/api/auth/callback/credentials",
  "headers": { "Content-Type": "application/x-www-form-urlencoded",
               "Cookie": "next-auth.csrf-token={{ck_alice}}" },
  "body": "csrfToken={{csrf_alice}}&email=alice{{uid}}%40x.com&password=secret123&json=true",
  "captures": [ { "var": "sess_alice", "from": "cookie.next-auth.session-token" } ] }
```

Later requests send `"headers": { "Cookie": "next-auth.session-token={{sess_alice}}" }`.
`cookie.<name>` reads a `Set-Cookie` value of the response.

## One query for both sides (shared schema)

```json
"db": {
  "logical": { "articles": { "key": ["author", "title"] } },
  "old": { "connection": { "kind": "command", "command": "${RIG_DIR}/rig/sqlq.sh old_db" },
           "tables": { "articles": "select a.title, a.slug, u.username as author from article a left join \"user\" u on u.id = a.author_id" } },
  "new": { "connection": { "kind": "command", "command": "${RIG_DIR}/rig/sqlq.sh new_db" },
           "tables": { "articles": "select a.title, a.slug, u.username as author from article a left join \"user\" u on u.id = a.author_id" } }
}
```

## Access matrix without registering twice

The matrix sends each endpoint's first request anonymously and as every role before the corpus runs it.
`POST /api/users` with a fixed body would then fail as a duplicate in the corpus. Restrict
`"matrix": { "methods": ["GET", "PUT", "DELETE"] }` when your corpus registers users with fixed names.
