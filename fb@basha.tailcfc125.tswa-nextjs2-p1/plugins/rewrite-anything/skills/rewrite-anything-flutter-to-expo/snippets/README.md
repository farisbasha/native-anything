# Snippets

Used on the Flutter original (a scratch copy) and in CI:

| File | When |
|---|---|
| `original-deeplink-manifest.xml` | Add the intent filter so a deep link opens each route of the original |
| `ensure_semantics.dart` | Keep Flutter's accessibility tree on so the frame check sees the widgets |
| `flutter-build.yml` | A GitHub workflow that builds a Flutter project's Release APK (copy to `.github/workflows/`) |
| `flutter-build.sh` | The build script the workflow runs: `flutter create` for the missing `android/` folder, an overlay, analyze, build |

None of these change what the original app does. List each one you use in `MAPPING.md`.
