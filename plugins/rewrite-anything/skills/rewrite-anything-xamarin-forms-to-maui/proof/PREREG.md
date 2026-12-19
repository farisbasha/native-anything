# Pre-registration: xamarin-forms-to-maui

Written 19 December 2026, before any port file exists. The original was built and captured on the hosted emulator to
check that it builds with its own toolchain, to choose the screens and to check that each one is reached and stable
(runs listed below). The port is not written yet: no port file exists in this repository or outside it, and nothing of a
port was built or captured.

Why: the first proof of the `xamarin-forms-to-maui` pack. Support for all Xamarin SDKs ended on 1 May 2024
(https://dotnet.microsoft.com/en-us/platform/support/policy/xamarin); .NET MAUI is the successor Microsoft names. A
Xamarin.Forms 5 application (classic Xamarin.Android, Mono, `Xamarin.Forms` namespaces, Shell, custom renderers, effects
from the Xamarin Community Toolkit, `Visual="Material"`, Resizetizer.NT images) moves to .NET MAUI 10 (one
single-project app, `Microsoft.Maui` namespaces, `MauiProgram` with a builder, handlers instead of renderers, the .NET
Community Toolkit for MAUI, MAUI's own image and font resources).

## Application

- Repository: https://github.com/davidortinau/Xappy
- Commit: `9298c62d504fe053e01c6c3c243e3ec3975c210d` (13 February 2021, "fixes", the repository's last commit; Xamarin.Forms
  5.0.0.2012)
- Licence: MIT, `LICENSE` at that commit (read; copyright 2019 David Ortinau). Copied as `examples/xappy-maui/LICENSE-original`.
- What it is and who uses it: Xappy, a Xamarin.Forms showcase application by David Ortinau that shows Shell and current
  Forms controls in one app (346 stars and 99 forks on GitHub, 19 December 2026). It is a showcase, not a store application; it was chosen because it uses most of what a Xamarin.Forms 5 app uses (below) and runs offline for most of its
  screens.
- Size: about 16,000 lines of C# and XAML (6,000 of them icon-font constants); a Shell with a flyout of six sections, 14
  registered push routes, 30 XAML pages and views. MVVM view models (`BaseViewModel`, `INotifyPropertyChanged`, `Command`,
  `QueryProperty` navigation parameters), Shell routes, `CollectionView`, `BindableLayout`, `ControlTemplate`, styles and
  `DynamicResource` themes, converters, behaviors (`EventToCommandBehavior`), an Android custom renderer
  (`PressableViewRenderer`), the Xamarin Community Toolkit (`TouchEffect` effect, `StateLayout`), `Visual="Material"`,
  Lottie, Xamanimation, Xamarin.Forms.Maps, Xamarin.Forms.DualScreen, Resizetizer.NT shared images, embedded fonts
  (Font Awesome, Fabric MDL2). Target SDK 29.
- Candidates you looked at and why you did not use them (GitHub searches for permissively licensed Xamarin.Forms apps, the
  curated list `yauhenipakala/open-source-xamarin-apps`):
  - `jamesmontemagno/app-ac-islandtracker` (MIT, 136 stars, a store app): every main screen uses commercial Syncfusion
    controls (charts, numeric inputs) that need a licence key, and friends features need its Azure backend.
  - `ionixjunior/XFAppDuolingoClone` (MIT, 92 stars, NavigationPage, four Android renderers): a clone of a trademarked
    product that ships a commercial font (DIN Next Rounded) and third-party characters' images.
  - `davidortinau/FlyMe` (MIT, 166 stars, Shell): its only Android renderer is an empty class.
  - `microsoft/SmartHotel360-Mobile` (MIT, 535 stars): Xamarin.Forms 3 era, most screens load from retired Azure services.
  - `sthewissen/KickassUI.*`, `felipebaltazar/Xam-Nubank`, `jamesmontemagno/app-peloton` (MIT): one to three screens, no
    renderer or effect.
  - `bykovme/nswallet` (GPL-3.0), `BenReierson/DragonFrontCompanion`, `jamesmontemagno/MyCoffeeApp` (no licence): not
    permissive.
  - `xamarin/xamarin-forms-samples` (Apache-2.0, the catalogue's sample): single-feature samples, none combines Shell, MVVM and
    a renderer in one application.
  None of the others was built or captured. Not in this repository before: no earlier proof, example or pack uses Xappy.

## Build of the original (`examples/xappy-maui/original/`)

Xamarin.Android never shipped for Linux. The original is built in the proof job on the hosted Ubuntu runner, where the
proof's emulator runs, by `build-original.sh` (`original_build`) with the toolchain of its date. Pinned by SHA-256 or image
digest: the Xamarin.Android package, the `mono` image, the JDK and the two SkiaSharp native packages. Pinned by version only:
the Android SDK components (sdkmanager), the Debian 10 packages libzip4 and libfontconfig1 (from archive.debian.org; the
archive is frozen) and the NuGet packages, which the original's projects reference by exact version (restored from nuget.org
without a lock file).

- **Xamarin.Android 11.1.0.17**, the official macOS package (Visual Studio 2019 16.8, Visual Studio for Mac 8.8, current when
  Xamarin.Forms 5.0.0.2012 shipped). Its MSBuild tasks and targets, reference assemblies (`MonoAndroid` v10.0) and the Android
  runtime libraries that go into the APK (`libmonodroid.so`, `libmonosgen-2.0.so`, the base class library) are used as they are.
- **Mono 6.12.0.182 and msbuild 16.10** (the official `mono` Docker image, pinned by digest), **Temurin JDK 11.0.25**,
  Android platform 29, build-tools 29.0.2, NDK r21e.
- The host programs the macOS package has only as Mach-O binaries are replaced by Linux builds of the same programs:
  `aapt2` (build-tools 29.0.2), the GNU `as`, `ld` and `strip` that assemble the per-app `libxamarin-app.so` (NDK r21e,
  GNU binutils, which NDK r23 removed; the macOS package has the same twelve file names under `Darwin/ndk/`), libzip 1.5 (Debian 10), and for the build-time image resizer Resizetizer.NT
  0.2.0 the Linux natives of the SkiaSharp 2.80.1 and HarfBuzzSharp 2.6.1.6 releases it bundles for macOS and Windows (same
  build date, 14 July 2020). Only `libxamarin-app.so` reaches the APK, and its content is generated by Xamarin.Android's tasks.
- Feasibility runs on this branch (android-proof, `original_build`): 50369494442 to 50378483307 fixed the toolchain one
  failure at a time (sdkmanager, binutils paths, libzip, `libdl.so`, SkiaSharp natives, a network timeout); 50379720265 built
  the first APK (`msbuild` 0 errors).

Build-time edits to the original. None changes how a screen looks or behaves; each is listed again in the port's mapping notes.

1. **Route hook** (`original.patch`: `RwaRoute.cs`, an `IntentFilter` for `xappy://` on `MainActivity` and one call after
   `LoadApplication`). A launch link `xappy://<section>[/<page>][?query]` selects the flyout section the way a tap in the flyout
   does (`Shell.CurrentItem`) and pushes `<page>` with the same `Shell.Current.GoToAsync` call and query the app's own buttons
   use (`IndexPageViewModel.Selected`, `ControlGallery.IndexPageViewModel.OnNav`, `ItemsPage.AddItem_Clicked`,
   `FlyoutFooterTemplate`). Without a link nothing changes. A link opens `MainActivity` directly, without the 1 s splash
   activity.
2. **Release configuration**: AOT and profiled AOT off (AOT needs the macOS-only cross compilers), one ABI (`x86_64`, the
   hosted emulator) and no per-ABI packages. Debug-signed with Xamarin.Android's generated debug key (the upload key is not
   public).

## Proof kind and setup

- Kind: app (`harness/contrib/pack-app.md`), Android, `rwa prove` with the replica comparator and element frames.
- Device: hosted `ubuntu-latest` (Ubuntu 26.04), Android emulator API 34 `google_apis` x86_64, profile **pixel_6** (1080 x
  2400, 420 dpi, 411.4 x 914.3 dp), `.github/workflows/android-proof.yml`, the original built in the job by
  `bash examples/xappy-maui/original/build-original.sh` (`original_build`). Emulator captures only, never mixed with phone captures.
- Light only. Xappy does not follow the system appearance: its theme is chosen in its own Settings page and kept in
  `Preferences`; a fresh install starts with the default (light) theme. Font scale 1.0, the emulator's locale (en-US).
- Data: none to seed. The to-do list is the app's in-memory `MockDataStore` (six items); every other registered screen is
  static or built from embedded resources.
- Port build: the .NET SDK 10 with the `maui-android` workload on the same runner (`native.build`); checked possible in
  50402189063 (SDK 10.0.405, workload manifest 10.0.110, the stock `dotnet new maui` template built for `android-x64`). The
  stock template is not the port.

## What the original's captures show

The original on both sides (`examples/xappy-maui/original-check/rewrite-anything.config.json`), light:

- Run 50398054602: the first nine screens below, reference plus three noise captures each: 100 % ink, 0 px largest cluster,
  0 dp frame delta. `photo-gallery` differed between captures (50.15 % ink, 120,954 px largest cluster): its view model
  shuffles the three guitar pictures with `new Random()` on every open, so the original varies and it is not registered.
- Run 50406308926: all twelve screens below, the same result (100 %, 0 px, 0 dp for every noise pair). The three flows ran
  on the original twice (as "original" and as "native"): every step of every flow ran, and each of the 11 checkpoint
  captures of the first pass is identical to the second outside the navigation-bar strip the driver masks. That run's
  report conversion failed on screens of the config the run did not capture, so the config now lists only the registered
  screens; run 50411465784 is the same check with it: 12 of 12 screens at 100 % ink, 0 px, 0 dp, noise floor 0, and flow match 3 of 3 flows, 11 of 11 checkpoints.
- Runs 50381155838 and 50398070049: `latest-news` stayed on "Loading..." (it downloads the Xamarin blog feed), and opening
  `other-login` stopped the emulator both times (`adb` lost the device while the page started its Lottie animation; the run
  then hung until its timeout). Diagnostic run 50424872141 (a branch-only script after the proof, logcat recorded): the link
  opens `MainActivity` ("Displayed ... +5s271ms"), the app logs no error, and 35 to 40 s later the emulator process is gone:
  no qemu process, `adb devices` empty, the emulator log ends without an error. The host emulator dies, not the app; it
  renders with `-gpu swiftshader_indirect` (`scripts/android-emulator.sh`, shared by every Android proof), which this pack
  does not change. The page stays out.
- Run 50416492802: `login` alone (the code-only page in C# markup) and `todo-add` again: 100 % ink, 0 px, 0 dp for every
  noise pair; the three flow variants used to find the darkening (below) ran every step, 17 of 17 checkpoints identical on
  both passes. Run 50419562655 is the final check, from this branch: all 13 screens 100 % ink, 0 px, 0 dp for every noise pair, and flow match 3 of 3 flows, 11 of 11 checkpoints.

Facts of the original the port must keep (from the source, seen in the captures):

- The flyout button's accessibility label is "OK": Xamarin.Forms 5.0.0 `ShellToolbarTracker.cs` (lines 339 to 469) gives the
  drawer toggle and the navigation button `Android.Resource.String.Ok` as their descriptions. Toolbar items are Android
  menu actions, drawn in capitals ("ADD", "SAVE") by `textAllCaps` of AppCompat's `Widget.AppCompat.ActionButton` style.
- `Visual="Material"` buttons and entries: capitals, Material underlined fields with a filled background.
- The to-do list opens with six items; saving a new item returns to the list with the item at the end.
- With the field still focused after typing, the checkpoint shows the cursor and the IME's navigation-bar buttons (the
  emulator has a hardware keyboard). An earlier version of `todo-add-item` ended the typing with Maestro's `hideKeyboard`;
  from then on every capture of the window was drawn darker (run 50406308926; run 50416492802 shows the step is the cause:
  without it nothing darkens). The step is removed: it is the test tool's doing, not the app's.

## What will be compared

Screens (first viewport), light: **13 screens**.

| Id | Route | State | Why it matters |
|---|---|---|---|
| working-file | `/working-file` | the Style Guide page (the first flyout section, the start page): colour swatches in a grid, text styles | styles, `DynamicResource`, a `CollectionView` grid, Shell title bar and flyout button |
| controls | `/controls` | the UI Controls gallery: grouped cards with icons for layouts, views, pages | `BindableLayout` groups, Resizetizer images, `Frame` |
| control-stacklayout | `/controls/control?control=StackLayout&template=StackLayoutControlTemplate` | the StackLayout control page: a card template, the property list with icons and a switch | `QueryProperty`, `ControlTemplate`, reflection-built property rows, `Switch` |
| control-button | `/controls/control?control=Button&template=` | the Button control page (no template of its own) | the same page with another query; a push from the gallery |
| scenarios | `/scenarios` | the Scenarios list with chevrons | `CollectionView` selection command, Font Awesome glyphs |
| todo | `/scenarios/todo` | the to-do list (six mock items), the "ADD" toolbar item | `ListView`, toolbar items, `MockDataStore` |
| todo-add | `/scenarios/todo/add` | the empty New Item form with "SAVE" | `Entry` and `Editor`, placeholders, a pushed page |
| product-details | `/scenarios/productdetails` | the product page: photo header, price, three Material buttons, description | `Visual="Material"`, the Community Toolkit `StateLayout`, `Span`s, layered layout over an image |
| onboarding | `/scenarios/onboarding` | the first onboarding slide and its page indicator | `CarouselView` and `IndicatorView`, full-bleed images |
| settings | `/working-file/settings` | the Settings page pushed from the flyout footer: theme cards, Visual radio buttons, a two-button navigation switch | `RadioButton`, a `ControlTemplate` card, `DynamicResource` theme colours |
| resources | `/resources` | the Resources section (one centred label) | the Shell section with an almost empty page |
| login | `/scenarios/login` | the login scenario: two entries, a button and a sign-up link, built in C# markup without XAML | the C# markup extensions of the app (`XamarinFormsMarkupExtensions.cs`), `Span` with a tap gesture |
| about | `/about` | the About section, General tab: the version list from the embedded `AppVersionInfo.json` | Shell tabs inside a flyout item, embedded resources, `ListView` with a `DataTemplateSelector` |

Behaviour: three Maestro flows (`examples/xappy-maui/flows/`), judged by `rwa flows run` in the same hosted runs (`flows`
input), each checkpoint like a screen, light:

| Flow | Checkpoints |
|---|---|
| [todo-add-item.yaml](../../../examples/xappy-maui/flows/todo-add-item.yaml) | 01-flyout, 02-list, 03-new-item, 04-typed, 05-list-after-save |
| [control-gallery.yaml](../../../examples/xappy-maui/flows/control-gallery.yaml) | 01-controls, 02-stacklayout, 03-back-to-controls |
| [scenario-product.yaml](../../../examples/xappy-maui/flows/scenario-product.yaml) | 01-scenarios, 02-product, 03-back-to-scenarios |

11 checkpoints: **11 flow results** next to the 13 screen results.

## Pass criteria

- A screen or checkpoint passes only with the default Android thresholds of `rwa prove` (ink match against the original, solid
  diff clusters, element frames): no waiver, no mask, no flat colour, no threshold change. The status and navigation bars are
  masked by the driver as for every Android proof.
- The noise floor of the original is measured in the same runs (`noise_floor`, 3 captures).
- The application passes with **13 of 13 screens and 11 of 11 checkpoints**, no failed step. Otherwise it fails and is
  reported with the numbers as they are. The first complete run of the port is kept before any fix.
- The ledger run is the light, all-screens run on `main` with the original built in the job by the committed command.
- No comparator, driver, threshold, screen list, route or flow change after the port starts; a necessary one is a dated
  amendment below.
- The port is written from the original's source and the pack's files. No coordinate, size, colour or text value read from a
  capture of the original goes into the port. The original's C# and XAML are carried over and changed only where the platform
  change requires it; every change is in the port log.

## Planted defects (fixed now)

Each is a build-time switch of the port (`RWA_DEFECT=<id>` in `build.sh` sets an MSBuild constant), built and proved alone on
the screen it touches, light. Caught = that screen does not pass AND the failure points at the defect: a reason names the
element, or a solid diff cluster overlaps the region listed in `examples/xappy-maui/defects.json`
(`scripts/android-defects.mjs`). Regions are dp, from the element bounds in the original's hierarchy (run 50381155838); the
onboarding page has no labelled elements, so d14's region is the indicator's place in that capture. The faithful build must
pass.

| Id | Screen | Defect |
|---|---|---|
| d01-primary-swatch | working-file | the ThemePrimary swatch filled with ThemeDark |
| d02-text-styles-case | working-file | the "Text Styles" heading written "Text styles" |
| d03-layouts-order | controls | Frame before StackLayout in the Layouts group |
| d04-views-heading-size | controls | the "Views" group heading one text style smaller |
| d05-button-case | control-stacklayout | the template's button text not in capitals |
| d06-switch-off | control-stacklayout | the CascadeInputTransparent switch drawn off |
| d07-scenario-order | scenarios | "Conversational" above "Map" |
| d08-no-chevron | scenarios | the chevron of "To Do List" not drawn |
| d09-item-text | todo | the second mock item named "Second Item" |
| d10-no-add | todo | the "ADD" toolbar item missing |
| d11-placeholder | todo-add | the description placeholder "Notes" |
| d12-price | product-details | the price $1,299 instead of $1,929 |
| d13-watch-colour | product-details | the WATCH button filled with the ADD TO CART colour |
| d14-indicator | onboarding | the second indicator dot selected |
| d15-entry-underline | todo-add | the Material entry handler drawn without its filled background |

## Not compared

- `latest-news` and the blog detail (download the Xamarin blog feed), About > Contributors (the GitHub API), `conversation`
  (avatars from remote URLs), the map (needs a Google Maps key; the original ships an empty one), `photo-gallery` (shuffled at
  random on every open, above), `other-login` (Lottie; opening it stopped the emulator twice, above).
- So the original's Android custom renderer (`PressableViewRenderer`, used only on `other-login`) and its one effect (the
  Community Toolkit's `TouchEffect`, used only on `photo-gallery`) are ported but not judged by any screen or flow. What is
  judged: XAML pages, bindings and MVVM view models, Shell (flyout, sections, tabs, routes with queries), `Visual="Material"`,
  the Community Toolkit's `StateLayout`, control templates, styles and resources.
- The splash activity (1 s), the flyout's animation, scrolling below the first viewport, long-press, sharing, rotation, dark
  themes chosen in Settings, font scale, other languages, the dual-screen layouts (Surface Duo), iOS and UWP, a physical phone.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
