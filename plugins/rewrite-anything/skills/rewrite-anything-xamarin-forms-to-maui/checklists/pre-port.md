---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: examples/xappy-maui/original/build-original.sh (android-proof runs 50369494442 to 50379720265, see proof/PREREG.md)
---
# Before the port

- pre-port.01 The original builds and runs on the proof's device with its own toolchain (classic Xamarin.Android, Mono), not retargeted to .NET 6+.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Pin the Xamarin.Android release of the original's date (the macOS package is still downloadable from Microsoft) and Mono 6.12 with msbuild 16 (the `mono` Docker image by digest); on Linux, give Xamarin.Android a `Linux/` host folder with aapt2 from build-tools and the NDK r21e GNU as/ld/strip under the same names.
- pre-port.05 Build Release with AOT and profiled AOT off and one ABI (`AndroidSupportedAbis=x86_64` for the emulator): AOT needs the macOS-only cross compilers. List it as a build-time edit.
- pre-port.06 Build-time packages that run native code on the build host (Resizetizer.NT runs SkiaSharp) ship macOS and Windows natives only; add the Linux natives of the same release next to them after restore.
- pre-port.07 Add a route hook: an `IntentFilter` with your scheme on the main activity that selects the Shell section and calls `Shell.Current.GoToAsync` with the app's own routes and queries. The splash activity is skipped by a link; nothing else changes.
- pre-port.08 Capture the original against itself before you register: screens that shuffle data (`new Random()`) or load from the network vary and cannot be judged.
