# The Flutter original on the iOS simulator (capture rules)

How to build and capture a Flutter original on the iOS simulator so that two captures of it are identical. The evidence is the
Flutter 3.50.3 source and the hosted runs of [`examples/streaks-expo`](../../../examples/streaks-expo) (`PREREG-IOS.md`).
Porting rules for iOS: [ios-rules.md](ios-rules.md).

## 1. Building the original for the simulator

- Flutter builds a simulator app in debug mode only (`flutter build ios --simulator --debug`): release and profile are AOT for
  devices. The app runs without the Flutter tool. Turn the debug banner off in the original only if it already is
  (`debugShowCheckedModeBanner: false` in Streaks).
- **Route hook.** The Android hook (`getInitialRoute` from the VIEW intent) becomes a `SceneDelegate` that creates the
  `FlutterEngine` itself and runs it with the launch URL as `initialRoute`, so `PlatformDispatcher.defaultRouteName` holds it
  before the first frame and the same Dart patch serves both platforms. Remove `UISceneStoryboardFile` and `UIMainStoryboardFile`
  (a storyboard would start a second, implicit engine on `/`) and set `FlutterDeepLinkingEnabled` to false: with deep linking on,
  `FlutterSceneLifeCycle` pushes a cold-start URL to the framework as a route after the first frame, which a `home:` app cannot
  resolve. Add the scheme under `CFBundleURLTypes`. Script: `examples/streaks-expo/original/build-original-ios.sh`.
- The iOS bundle id comes from `flutter create`: `--project-name streaks_habits` gives `dev.rewriteanything.streaksHabits`
  (an iOS bundle id cannot hold `_`). The Expo port needs `ios.bundleIdentifier` in `app.json` for the same reason.

## 2. Text fields and the keyboard

- A single-line `TextField`'s keyboard action defaults to `TextInputAction.done` (`EditableText`): `returnKeyType="done"`.
- The soft keyboard: the Android proof build hides it because the Flutter original started no IME on the emulator. On iOS the
  original's autofocused field DOES open the system keyboard on the simulator (captured on the hosted iPhone 16, iOS 26.5): both
  apps use the system keyboard through `UITextInput`, so the port keeps the platform's behaviour (`showSoftInputOnFocus` is only
  turned off on Android) and the keyboard is part of the compared screen. Keyboard type, capitalisation and the return key must
  match (`autoCapitalize="sentences"`, `returnKeyType="done"`), or the keys differ.
- A new simulator shows an animated "slide to type" introduction over the first keyboard, so a screen with a focused field never
  settles. The iOS proof workflow writes the device's keyboard preferences before its first boot (Flutter-original path).
- **Capture mode: a steady caret on both sides.** Both carets blink with UIKit's keyframes (a 1 s cycle, `iOSBlinkingCaretKeyFrames`),
  and the driver wants 3 identical frames 0.6 s apart, so a focused-field screen settles only by chance. In capture mode the original sets
  `EditableText.debugDeterministicCursor` (patch behind `--dart-define=RWA_PROOF=true`). The port hides UIKit's caret
  (`caretHidden`) and draws Flutter's iOS caret: `cursorWidth` 2, radius 2, height = the line height + 2 (`_computeCaretPrototype`),
  centred on the line, x clamped to 0 at the start of an empty field, colour `colorScheme.primary` (`rendering/editable.dart`).
  These are proof builds only, like a frozen clock.

## 3. What a debug original paints and a release one does not

The Flutter original can only run as a debug build on the simulator (rule 1 above), so debug-only painting shows up in its captures. Streaks'
`MiniBars` column overflows its 138 dp box on the tallest bars (110 dp bar + two `labelSmall` lines + 10 dp of gaps): a release build
clips silently (the Android proof), a debug build paints the yellow and black overflow stripe and "BOTTOM OVERFLOWED BY 14 PIXELS".
The port does not draw a debug indicator; the region is reported, not copied (see the proof README, "Not covered").
