# Proof

There is no proof for this pack yet. What exists:

- The Flutter profile (inventory, assess, build) is covered by fixtures and tests in the repository
  (`test/profile-flutter.test.ts`).
- The checking loop with a Flutter app on the device is exercised in the other direction: Streakly, Expo to Flutter
  ([`expo-to-flutter/proof`](../../expo-to-flutter/proof/README.md)).

The first real Flutter-to-Expo port should record its parity report here and link it from `pack.yaml` (`proof.report`).
The pack stays `experimental` until then, and after that until the proof is reproduced in CI.
