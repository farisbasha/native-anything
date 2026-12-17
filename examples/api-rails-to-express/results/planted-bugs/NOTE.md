# Planted defects

The Express port with the four patches of [../../planted](../../planted) applied
(`PLANT=topic-delete-without-owner-check,reply-hard-delete,json-time-without-milliseconds,like-own-topic-allowed`), replayed
against the unmodified Rails application with `planted-bugs.api.json` (277 corpus requests per side, no probes, no noise run).
Result: 361 of 384 items pass; 11 high, 27 medium, 0 low finding(s).

- Topic deleted without the owner check: caught as "new opened a door" in the access matrix (4 high) and as status and row
  differences in the corpus.
- Reply hard delete: caught by the database comparison (replies and actions rows missing).
- Like of own topic allowed: caught by the database comparison (`topics.likes_count` 0 against 1) and response values.
- JSON time without milliseconds: NOT caught. The default timestamp normalisation masks ISO times, so the comparator cannot see
  the missing `.000`. This is a limit of the normalisation policy, written down here rather than hidden; the unit test in
  `port/test/port.test.ts` covers the time format.
