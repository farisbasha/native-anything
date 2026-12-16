# native-anything (moved)

`native-anything` is now **[rewrite-anything](https://github.com/farisbasha/rewrite-anything)**.

```sh
npm i -g rewrite-anything   # commands: rewrite-anything, rwa
```

This package only keeps the old `nativeany` command working: it forwards to `rwa` and prints a one-line deprecation hint
on stderr (silence it with `REWRITE_ANYTHING_QUIET_DEPRECATION=1`). It depends on `rewrite-anything`, so installing it
installs the real tool. New work should use `rwa`.

Source: [packages/native-anything](https://github.com/farisbasha/rewrite-anything/tree/main/packages/native-anything).
Policy: [docs/policies/versioning.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/policies/versioning.md#deprecations).
MIT licence.
