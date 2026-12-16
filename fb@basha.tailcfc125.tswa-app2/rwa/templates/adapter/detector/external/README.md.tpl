# {{title}} detector

A rewrite-anything stack detector, written as a command adapter (protocol `rwa.adapter/0`, kind `detector`). It tells
`rwa detect` about a stack the built-in detectors do not know. rewrite-anything runs it only because **you** pass it
on the command line; it is never discovered or installed by name, and never read from the folder being scanned.

## Use

```
rwa detect path/to/repo --detector "node ./{{id}}/adapter.mjs"
```

Its stacks are merged with the built-in ones: for the same folder and framework id, the more confident one wins.

## Prove it

```
rwa conformance detector --source sample --golden golden.json -- node adapter.mjs
```

Every line must say PASS (skips are listed with the reason). The kit also checks that the sample folder is left
untouched. Then replace the sample logic in `adapter.mjs` (`TODO(adapter)`), keep `sample/` and `golden.json` in
step, and run the command again.

Guide: docs/detect.md in the rewrite-anything repository. Licence: MIT.
