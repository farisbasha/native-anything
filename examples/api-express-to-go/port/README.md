# The Go port

Put the port's source here: code only, small, permissive licence, no build outputs and no `node_modules`.
`rig/Dockerfile.new` builds this folder into the image `rwa-eg-new`; it expects a `package.json` and an `index.js`. The app listens
on port 3001 and reads the database settings the rig passes as environment variables (see `start_app` in `rig/rig.sh`).
A target that needs a build step (TypeScript, Java, Go) builds it inside `rig/Dockerfile.new`; this folder keeps source only. `rwa new proof <pack-id> --lang ts` writes that Dockerfile for TypeScript.
Copy the original's licence into `LICENSE-original`. This file is a note for you: keep it as the port's own README or delete it, nothing checks it.
