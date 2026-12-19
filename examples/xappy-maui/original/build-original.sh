#!/usr/bin/env bash
# Builds the Xappy original (Xamarin.Forms 5.0.0.2012, classic Xamarin.Android, February 2021) for the proof: clones the
# pinned commit, applies original.patch (the route hook, see packs/xamarin-forms-to-maui/proof/PREREG.md) and leaves
# $ORIG_OUT/original.apk (Release, x86_64, assemblies embedded, debug-signed).
#
# Toolchain of February 2021 (pinned by SHA-256 or digest unless a line says otherwise):
# - Xamarin.Android 11.1.0.17 (Visual Studio 2019 16.8 / Visual Studio for Mac 8.8), the official macOS package. Its managed
#   MSBuild tasks, targets, reference assemblies and Android runtime libraries are used as they are.
# - Mono 6.12.0.182 with msbuild 16.10 (the official `mono` Docker image, pinned by digest).
# - Temurin JDK 11.0.25; by version only: Android platform 29, build-tools 29.0.2, NDK r21e (sdkmanager), libzip4 and
#   libfontconfig1 from the frozen Debian 10 archive, the NuGet packages the projects name by exact version.
# Xamarin.Android never shipped for Linux, so the few HOST programs that the macOS package has only as Mach-O binaries are
# replaced by Linux builds of the same programs: aapt2 (build-tools 29.0.2), the GNU as/ld/strip that link
# libxamarin-app.so (NDK r21e, the binutils Xamarin.Android 11 bundles), libzip 1.5 (Debian 10) and, for the build-time image
# resizer Resizetizer.NT 0.2.0, the Linux natives of the SkiaSharp 2.80.1 / HarfBuzzSharp 2.6.1.6 release it bundles for
# macOS and Windows. None of them is in the APK except libxamarin-app.so (generated per app, assembled by those tools).
# Build-time settings changed from the original Release configuration: AOT and profiled AOT off, one ABI (x86_64) and no
# per-ABI packages (the hosted emulator is x86_64; AOT needs the macOS-only cross compilers). Run from the repo root.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
SOURCE_REPO="${SOURCE_REPO:-https://github.com/davidortinau/Xappy}"
SOURCE_SHA="${SOURCE_SHA:-9298c62d504fe053e01c6c3c243e3ec3975c210d}"
HERE="$(cd "$(dirname "$0")" && pwd)"
W="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/xappy-original"; rm -rf "$W"; mkdir -p "$W"; cd "$W"
get() { curl -fsSL --retry 5 --retry-all-errors -o "$2" "$1"; echo "$3  $2" | sha256sum -c -; }

XA_VER=11.1.0.17
get https://download.visualstudio.microsoft.com/download/pr/0142cedc-cdb3-4cac-a283-528de1d7de14/62c7d5d44542f6584c3444b637a07f11/xamarin.android-11.1.0.17.pkg \
  xa.pkg c6fe23687fcdec86b845a5ca26fe8ad39d0a42ccfecd0d1250c227eb8aabcf24
mkdir pkg && (cd pkg && 7z x -y ../xa.pkg > /dev/null)
mkdir root && (cd root && gunzip -c ../pkg/xamarin.android.pkg/Payload | cpio -idm --quiet)
rm -rf xa.pkg pkg
XA_REL="root/Library/Frameworks/Xamarin.Android.framework/Versions/$XA_VER/lib/xamarin.android"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM=$(ls "$SDK"/cmdline-tools/*/bin/sdkmanager | sort -V | tail -1)
(yes || true) | JAVA_HOME="${JAVA_HOME_17_X64:-${JAVA_HOME:-}}" "$SDKM" --licenses > /dev/null 2>&1 || true
JAVA_HOME="${JAVA_HOME_17_X64:-${JAVA_HOME:-}}" "$SDKM" --install "platforms;android-29" "build-tools;29.0.2" "ndk;21.4.7075529" > /dev/null
NDK="$SDK/ndk/21.4.7075529"
# the Linux host folder next to Darwin/: same file names, Linux builds of the same tools
L="$W/$XA_REL/xbuild/Xamarin/Android/Linux"; mkdir -p "$L/ndk"
cp "$SDK/build-tools/29.0.2/aapt2" "$L/aapt2"
for a in x86_64-linux-android i686-linux-android aarch64-linux-android arm-linux-androideabi; do
  for t in as ld strip; do
    cp "$(find "$NDK/toolchains" -path '*prebuilt/linux-x86_64/bin/*' -name "$a-$t" | sort | head -1)" "$L/ndk/$a-$t"
  done
done

JDK="$W/jdk11"
get https://github.com/adoptium/temurin11-binaries/releases/download/jdk-11.0.25%2B9/OpenJDK11U-jdk_x64_linux_hotspot_11.0.25_9.tar.gz \
  jdk.tgz 191baa2e052627614022171400a917d28f0987dc54da48aaf07b06f552bb9884
mkdir -p "$JDK" && tar -xzf jdk.tgz -C "$JDK" --strip-components=1 && rm jdk.tgz

mkdir -p "$W/skia"
get https://api.nuget.org/v3-flatcontainer/skiasharp.nativeassets.linux/2.80.1/skiasharp.nativeassets.linux.2.80.1.nupkg \
  sk.nupkg b4497db09138499da8813d5a8549f2d2b563e945e5f29e496b65a485c7508cca
get https://api.nuget.org/v3-flatcontainer/harfbuzzsharp.nativeassets.linux/2.6.1.6/harfbuzzsharp.nativeassets.linux.2.6.1.6.nupkg \
  hb.nupkg 102314e294afcd1c6f1de6eacb03339e289bcfc095134eabca516a7edacc15e5
unzip -q -j -o sk.nupkg runtimes/linux-x64/native/libSkiaSharp.so -d skia
unzip -q -j -o hb.nupkg runtimes/linux-x64/native/libHarfBuzzSharp.so -d skia

git clone --quiet "$SOURCE_REPO" "$W/src"
git -C "$W/src" checkout --quiet "$SOURCE_SHA"
git -C "$W/src" apply "$HERE/original.patch"

docker run --rm -e XA="/w/$XA_REL" -v "$W:/w" -v "$SDK:/sdk" -v "$JDK:/jdk" -v "$NDK:/ndk" -v "$HERE:/here:ro" \
  mono@sha256:34d816779b1248b5cfd095770b64ecbaf1798e2aca693a91c11a018dce9c7ad5 bash /here/build-in-mono.sh
APK="$W/src/Xappy/Xappy.Android/bin/Release/com.microsoft.Xappy-Signed.apk"
mkdir -p "$ORIG_OUT"; cp "$APK" "$ORIG_OUT/original.apk"
echo "original: $ORIG_OUT/original.apk ($(stat -c %s "$APK") bytes)"
