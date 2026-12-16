---
when: phase=scaffold|port|fix
evidence: examples/api-realworld/rig/Dockerfile.gin
---
# Go (Gin, Echo, Fiber and net/http): arriving (the port is Go)

## setup.01 Bind to the PORT variable
- level: must
- check: G8

Read `os.Getenv("PORT")` and listen on `":" + port`. Build the binary and run it, not `go run`.
Do: `PORT=3001 ./app`, with `ENV PORT=8080` as the image default (examples/api-realworld/rig/Dockerfile.gin).
Don't: hard-code the original's port; both sides run at once.

## setup.02 Set the 404, 405 and error handlers first
- level: must
- check: G16

Gin: `r.NoRoute`, `r.NoMethod` with `HandleMethodNotAllowed`. Echo: `e.HTTPErrorHandler`. Fiber: `fiber.Config{ErrorHandler: ...}`.
net/http: wrap the mux. Give each the original's status codes and body shape.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: rely on the framework's default 404 unless the original returns the same one.

## setup.03 Tag every response field
- level: must
- check: G16

Give each field a `json:"name"` tag with the original's key. Add `omitempty` only where the original leaves the key out.
Do: start slices as `[]T{}` where the original returns `[]`.
Don't: return a nil slice where the original returns an empty list.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: load the seed from the original's SQL or fixture file.
Don't: let `AutoMigrate` create a schema that differs from the original's.

## setup.05 Set the router's slash and case options
- level: should
- check: review

Set Gin's `RedirectTrailingSlash`, Fiber's `StrictRouting` and `CaseSensitive` to what the original answers.
