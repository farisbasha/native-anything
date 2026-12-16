# Sample licences

- **shiyi-expo** is a port of [jackli01030/shiyi-math-practice](https://github.com/jackli01030/shiyi-math-practice),
  MIT licence, copyright (c) 2026 jackli01030. The original licence text is in
  [shiyi-expo/LICENSE-original](shiyi-expo/LICENSE-original). `src/data/questions.ts`, `src/types/question.ts` and
  `src/utils/practice.ts` are copied from it unchanged; the other files are ports of the original's components.
- The original has no images or fonts; it draws icons with Unicode characters. Nothing else is copied.
- The Expo app files (`App.tsx`, `index.ts`, `src/determinism.ts`, `src/rwa-defects.ts`, the gate scripts) are
  part of rewrite-anything and follow the licence of this repository (MIT).

- **notes-expo** is a port of [sherksiva/reacttsnotpad](https://github.com/sherksiva/reacttsnotpad) at commit
  `3097a0c9398632a3f9751bfddfdce4870deecd56`, MIT licence, copyright (c) 2025 SivaprakashRaman. The original licence text is in
  [notes-expo/LICENSE-original](notes-expo/LICENSE-original). `src/types.ts` is copied from it, reduced to the types the port uses;
  the other files are ports of the original's components and hooks (the structure, texts and state logic follow the original).
- The original has no images; the one image in the port is the dropdown chevron (`src/assets/chevron.png`), a small PNG generated
  for this example, not copied.

- **habit-tracker-expo** is a port of [thetanishquejain/habit-tracker](https://github.com/thetanishquejain/habit-tracker) at commit
  `a14bde8b440164a625af5e3c056e6f6e298fce9b`, MIT licence. The original licence text is in
  [habit-tracker-expo/LICENSE-original](habit-tracker-expo/LICENSE-original). The app's logic (types, utils, services, contexts)
  is copied from it; the UI is new. The PNGs in `src/assets/` stand in for the emoji and icons the original draws as text or SVG
  (the header check mark, check, close, coin, moon) and an empty chart frame; see [MAPPING.md](habit-tracker-expo/MAPPING.md).
