#!/usr/bin/env bash
# Runs inside the pinned mono:6.12.0.182 image (Debian 10), called by build-original.sh. /w is the work folder.
set -euo pipefail
mono --version | head -1; msbuild -version | tail -1
# Debian 10 moved to archive.debian.org: libzip 1.5 (read by libZipSharp, which the macOS package pairs with libzip.dylib)
# and fontconfig (SkiaSharp)
echo "deb http://archive.debian.org/debian buster main" > /etc/apt/sources.list
apt-get -o Acquire::Check-Valid-Until=false update -qq > /dev/null 2>&1 || true
apt-get install -y -qq libzip4 libfontconfig1 > /dev/null
ln -sf /usr/lib/x86_64-linux-gnu/libzip.so.4 "$XA/xbuild/Xamarin/Android/libzip.so"
# SkiaSharp 2.80 dlopens "libdl.so", which only the C development package links; point it at the runtime library
[ -e /usr/lib/x86_64-linux-gnu/libdl.so ] || ln -s /lib/x86_64-linux-gnu/libdl.so.2 /usr/lib/x86_64-linux-gnu/libdl.so
mkdir -p /usr/lib/mono/xbuild/Xamarin /usr/lib/mono/xbuild-frameworks
ln -sfn "$XA/xbuild/Xamarin/Android" /usr/lib/mono/xbuild/Xamarin/Android
ln -sfn "$XA/xbuild-frameworks/MonoAndroid" /usr/lib/mono/xbuild-frameworks/MonoAndroid
cd /w/src/Xappy/Xappy.Android
msbuild -nologo -v:q -t:Restore
for d in build buildTransitive; do cp /w/skia/*.so /root/.nuget/packages/resizetizer.nt/0.2.0/$d/; done
set +e
msbuild -nologo -v:n -t:SignAndroidPackage -p:Configuration=Release \
  -p:AotAssemblies=false -p:AndroidEnableProfiledAot=false -p:AndroidCreatePackagePerAbi=false -p:AndroidSupportedAbis=x86_64 \
  -p:AndroidSdkDirectory=/sdk -p:JavaSdkDirectory=/jdk -p:AndroidNdkDirectory=/ndk > /w/build.log 2>&1
rc=$?
grep -E "aapt2\"? |/ndk/|Linux/|error" /w/build.log | cut -c1-240 | head -20
tail -6 /w/build.log
exit $rc
