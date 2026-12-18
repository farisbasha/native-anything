---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: packs/gatsby-to-nextjs/proof/PREREG.md (two builds of the sample, the A/A runs)
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same content files (markdown, images, config) are available to both sides.
- pre-port.04 Build the original from its own lockfile (`bun.lockb`, `package-lock.json` or `yarn.lock`) with the package manager it names, at a pinned version.
- pre-port.05 Build it twice and diff the output: build-time dates and unstable orders are the original's own noise, not port bugs.
- pre-port.06 List every address the served build answers before porting, from the site itself (links, feed, sitemaps, manifest, images).
- pre-port.07 Look for posts with the same date: a default Gatsby build orders them differently from build to build. Build the original with `UV_THREADPOOL_SIZE=1` and check that the order holds over several clean builds on the machine that judges.
