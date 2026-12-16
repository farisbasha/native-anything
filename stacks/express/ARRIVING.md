---
when: phase=scaffold|port|fix
evidence: examples/api-express-to-hono
---
# Express: arriving (the port is Express)

## setup.01 Start from scripts.start and a PORT variable
- level: must
- check: G8

Give the port `"start": "node src/server.js"` and `app.listen(process.env.PORT)`. The config's `new.start` runs it in
the background on the port the config names.
Do: `PORT=3001 npm start`.
Don't: hard-code the original's port; both sides run at once.

## setup.02 Register the parsers the original uses, no more
- level: must
- check: G16

Add `express.json()` with the original's size limit. Add `express.urlencoded()` only if the original accepts forms.
Do: `app.use(express.json({ limit: '100kb' }))` when that is what the original registers.
Don't: add `express.text()` because the target framework parses text by default.
Why: an extra parser changes `req.body` for requests the original rejected.

## setup.03 Add the error and 404 handlers last
- level: must
- check: G16

`app.use(notFound)` and `app.use((err, req, res, next) => ...)` go after every router, in that order, with the
original's status codes and body shape.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: rely on Express's default HTML error page unless the original returns it.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: `"reset": "npm run db:drop && npm run migrate && node seed.js"`, with the seed file the original uses.
Don't: seed the port with its own fixtures; G9 compares the rows both sides start from.

## routes.01 Mount routers at the original's full paths
- level: should
- check: review

Use one router per original prefix and `app.use('<prefix>', router)`. Turn on `strict routing` only when the
original has it.
