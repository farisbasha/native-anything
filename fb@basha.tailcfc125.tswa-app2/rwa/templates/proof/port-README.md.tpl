# The {{toTitle}} port

Put the port's source here: code only, small, permissive licence, no build outputs and no `node_modules`.
`rig/Dockerfile.new` builds this folder into the image `{{prefix}}-new`; it expects a `package.json` and an
`index.js` that listens on port 3001 and reads the database settings the rig passes as environment variables
(see `start_app` in `rig/rig.sh`). Change `rig/Dockerfile.new` if your target is not Node.
Copy the original's licence into `LICENSE-original`.
