#!/usr/bin/env bash
# Feasibility probe (lane xamarin-maui, never merged): which parts of classic Xamarin.Android are host-native, and
# can mono + msbuild of 2021 run on the hosted Ubuntu runner. Always exits 1 (no APK).
set -uo pipefail
W="${RUNNER_TEMP:-/tmp}/xa"; mkdir -p "$W"; cd "$W"
uname -a; cat /etc/os-release | head -3; docker --version; which 7z bsdtar cpio xar || true
curl -fsSL -o xa.pkg https://download.visualstudio.microsoft.com/download/pr/ef2c7d68-5116-4149-9d96-cd5cb3b648fc/7774e19f50fd2156adaab04500e38a58/xamarin.android-11.3.0.4.pkg
sha256sum xa.pkg; ls -la xa.pkg
mkdir pkg && (cd pkg && 7z x -y ../xa.pkg > /dev/null; ls -la; find . -maxdepth 2)
P=$(find pkg -name 'Payload*' | head -1); echo "payload: $P"; file "$P"
mkdir root && (cd root && (gunzip -c "../$P" 2>/dev/null || cat "../$P") | cpio -idm --quiet 2>&1 | tail -2; find . -maxdepth 6 -type d | head -40)
XB=$(find root -type d -path '*xbuild/Xamarin/Android' | head -1); echo "XB=$XB"
ls "$XB" | head -100
echo "== host-native files (Mach-O) =="; find root -type f -exec file {} + | grep -i 'mach-o' | sed 's|^root/||' | head -200
echo "== frameworks =="; find root -type d -path '*xbuild-frameworks/MonoAndroid/*' -maxdepth 12 | head
echo "== dll.config / dllmap =="; find root -name '*.dll.config' | head; for f in $(find root -name '*.dll.config' | head -5); do echo "-- $f"; cat "$f"; done
echo "== mono docker =="; docker run --rm mono:6.12.0.182 sh -c 'mono --version | head -1; which msbuild xbuild csc; ls /usr/lib/mono | head -40' 2>&1 | tail -50
docker image inspect mono:6.12.0.182 --format '{{index .RepoDigests 0}}' || true
echo "== mono apt (focal) in ubuntu:20.04 =="
docker run --rm ubuntu:20.04 bash -c 'export DEBIAN_FRONTEND=noninteractive; apt-get update -qq >/dev/null; apt-get install -y -qq gnupg ca-certificates curl >/dev/null; curl -4 -fsSL "https://keyserver.ubuntu.com/pks/lookup?op=get&search=0x3FA7E0328081BFF6A14DA29AA6A19B38D3D831EF" | gpg --dearmor > /usr/share/keyrings/mono.gpg; echo "deb [signed-by=/usr/share/keyrings/mono.gpg] https://download.mono-project.com/repo/ubuntu stable-focal main" > /etc/apt/sources.list.d/mono.list; apt-get update -qq 2>&1 | tail -2; apt-cache policy mono-complete msbuild | head -20; apt-cache madison msbuild mono-complete | head' 2>&1 | tail -40
exit 1
