#!/usr/bin/env bash
# Feasibility build (lane xamarin-maui): Xappy (Xamarin.Forms 5.0.0.2012) with classic Xamarin.Android 11.1.0.17 and
# Mono 6.12 / msbuild in the pinned mono Docker image, on the hosted Ubuntu runner. Host-only tools that the macOS
# package ships as Mach-O (aapt2, GNU binutils for libxamarin-app.so, libzip) come from the Android SDK, NDK r21e and Debian.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
W="${RUNNER_TEMP:-/tmp}/xa"; rm -rf "$W"; mkdir -p "$W"; cd "$W"
XA_VER=11.1.0.17
curl -fsSL --retry 5 --retry-all-errors -o xa.pkg https://download.visualstudio.microsoft.com/download/pr/0142cedc-cdb3-4cac-a283-528de1d7de14/62c7d5d44542f6584c3444b637a07f11/xamarin.android-11.1.0.17.pkg
sha256sum xa.pkg
mkdir pkg && (cd pkg && 7z x -y ../xa.pkg > /dev/null)
mkdir root && (cd root && gunzip -c ../pkg/xamarin.android.pkg/Payload | cpio -idm --quiet)
XA="$W/root/Library/Frameworks/Xamarin.Android.framework/Versions/$XA_VER/lib/xamarin.android"
ls -la "$W/root/Library/Frameworks/Mono.framework/External/xbuild/Xamarin" "$W/root/Library/Frameworks/Mono.framework/External/xbuild-frameworks" || true
ls "$XA/xbuild/Xamarin/Android/Darwin" "$XA/xbuild/Xamarin/Android/Darwin/ndk" || true

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM=$(ls "$SDK"/cmdline-tools/*/bin/sdkmanager | sort -V | tail -1); echo "sdkmanager: $SDKM"; ls "$SDK" "$SDK/cmdline-tools"
export JAVA_HOME="${JAVA_HOME_17_X64:-$JAVA_HOME}"
(yes || true) | "$SDKM" --licenses > /dev/null 2>&1 || true
"$SDKM" --install "platforms;android-29" "build-tools;29.0.2" "ndk;21.4.7075529" 2>&1 | tail -5
NDK="$SDK/ndk/21.4.7075529"
# Linux host folder next to Darwin: same file names, Linux builds of the same tools
L="$XA/xbuild/Xamarin/Android/Linux"; mkdir -p "$L/ndk"
cp "$SDK/build-tools/29.0.2/aapt2" "$L/aapt2" || true
for a in x86_64-linux-android i686-linux-android aarch64-linux-android arm-linux-androideabi; do
  for t in as ld strip; do
    f=$(find "$NDK/toolchains" -path '*prebuilt/linux-x86_64/bin/*' -name "$a-$t" | sort | head -1)
    echo "$a-$t <- $f"; cp "$f" "$L/ndk/$a-$t"
  done
done
ls -la "$L" "$L/ndk"

JDK="$W/jdk11"; curl -fsSL --retry 5 --retry-all-errors -o jdk.tgz https://github.com/adoptium/temurin11-binaries/releases/download/jdk-11.0.25%2B9/OpenJDK11U-jdk_x64_linux_hotspot_11.0.25_9.tar.gz
echo "191baa2e052627614022171400a917d28f0987dc54da48aaf07b06f552bb9884  jdk.tgz" | sha256sum -c -
mkdir -p "$JDK" && tar -xzf jdk.tgz -C "$JDK" --strip-components=1

# Resizetizer.NT 0.2.0 runs SkiaSharp 2.80.1 on the build host and ships only its macOS and Windows natives: the Linux
# natives of the same release (SkiaSharp 2.80.1, HarfBuzzSharp 2.6.1.6, both built 14 July 2020) go next to them
mkdir -p "$W/skia"
curl -fsSL --retry 5 --retry-all-errors -o sk.nupkg https://api.nuget.org/v3-flatcontainer/skiasharp.nativeassets.linux/2.80.1/skiasharp.nativeassets.linux.2.80.1.nupkg
echo "b4497db09138499da8813d5a8549f2d2b563e945e5f29e496b65a485c7508cca  sk.nupkg" | sha256sum -c -
curl -fsSL --retry 5 --retry-all-errors -o hb.nupkg https://api.nuget.org/v3-flatcontainer/harfbuzzsharp.nativeassets.linux/2.6.1.6/harfbuzzsharp.nativeassets.linux.2.6.1.6.nupkg
echo "102314e294afcd1c6f1de6eacb03339e289bcfc095134eabca516a7edacc15e5  hb.nupkg" | sha256sum -c -
unzip -j -o sk.nupkg runtimes/linux-x64/native/libSkiaSharp.so -d "$W/skia"; unzip -j -o hb.nupkg runtimes/linux-x64/native/libHarfBuzzSharp.so -d "$W/skia"
git -c http.lowSpeedLimit=1000 clone --quiet https://github.com/davidortinau/Xappy "$W/src"; git -C "$W/src" checkout --quiet 9298c62d504fe053e01c6c3c243e3ec3975c210d

cat > "$W/inner.sh" <<'IN'
set -uxo pipefail
mono --version | head -1; msbuild -version | tail -1; cat /etc/os-release | head -2
ls /usr/lib/mono/msbuild/Current/bin/Sdks 2>&1 | head -30
apt-get update 2>&1 | tail -5
if ! apt-get install -y libzip4 2>&1 | tail -3; then :; fi
if ! ls /usr/lib/x86_64-linux-gnu/libzip.so* >/dev/null 2>&1; then
  . /etc/os-release
  echo "deb http://archive.debian.org/debian $VERSION_CODENAME main" > /etc/apt/sources.list
  apt-get -o Acquire::Check-Valid-Until=false update 2>&1 | tail -3
  apt-get install -y libzip4 2>&1 | tail -3
fi
# SkiaSharp (Resizetizer.NT, a build-time image resizer) dlopens "libdl.so" (only in libc6-dev) and needs fontconfig
apt-get install -y libfontconfig1 2>&1 | tail -2
[ -e /usr/lib/x86_64-linux-gnu/libdl.so ] || ln -s /lib/x86_64-linux-gnu/libdl.so.2 /usr/lib/x86_64-linux-gnu/libdl.so
ls -la /usr/lib/x86_64-linux-gnu/ | grep -iE "zip|libdl"
Z=$(ls /usr/lib/x86_64-linux-gnu/libzip.so.* | head -1); ln -sf "$Z" "$XA/xbuild/Xamarin/Android/libzip.so"
mkdir -p /usr/lib/mono/xbuild/Xamarin /usr/lib/mono/xbuild-frameworks
ln -sfn "$XA/xbuild/Xamarin/Android" /usr/lib/mono/xbuild/Xamarin/Android
ln -sfn "$XA/xbuild-frameworks/MonoAndroid" /usr/lib/mono/xbuild-frameworks/MonoAndroid
cd /w/src/Xappy/Xappy.Android
msbuild -nologo -v:q -t:Restore > /w/restore.log 2>&1 || tail -30 /w/restore.log
for d in build buildTransitive; do cp /w/skia/*.so /root/.nuget/packages/resizetizer.nt/0.2.0/$d/; done
msbuild -nologo -v:n -restore -t:SignAndroidPackage -p:Configuration=Release \
  -p:AotAssemblies=false -p:AndroidEnableProfiledAot=false -p:AndroidCreatePackagePerAbi=false -p:AndroidSupportedAbis=x86_64 \
  -p:AndroidSdkDirectory=/sdk -p:JavaSdkDirectory=/jdk -p:AndroidNdkDirectory=/ndk > /w/build.log 2>&1
echo "msbuild exit $?"
grep -nE "error|warning XA|Using .*aapt2|binutils" /w/build.log | head -80
tail -40 /w/build.log
find bin/Release -name '*.apk' -exec ls -la {} \;
IN
docker run --rm -e XA="/w/root/Library/Frameworks/Xamarin.Android.framework/Versions/$XA_VER/lib/xamarin.android" \
  -v "$W:/w" -v "$SDK:/sdk" -v "$JDK:/jdk" -v "$NDK:/ndk" \
  mono@sha256:34d816779b1248b5cfd095770b64ecbaf1798e2aca693a91c11a018dce9c7ad5 bash /w/inner.sh
APK=$(find "$W/src/Xappy/Xappy.Android/bin/Release" -name '*-Signed.apk' | head -1)
mkdir -p "$ORIG_OUT"; cp "$APK" "$ORIG_OUT/original.apk"
