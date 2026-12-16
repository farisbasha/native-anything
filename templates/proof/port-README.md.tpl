# The {{toTitle}} port

Put the port's source here: code only, small, permissive licence, no build outputs and no `node_modules`.
`rig/Dockerfile.new` builds this folder into the image `{{prefix}}-new`; it expects {{portExpects}}. The app listens
on port 3001 and reads the database settings the rig passes as environment variables (see `start_app` in `rig/rig.sh`).
{{buildNote}}
Copy the original's licence into `LICENSE-original`. This file is a note for you: keep it as the port's own README or delete it, nothing checks it.
